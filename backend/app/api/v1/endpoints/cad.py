"""Bounded drawing uploads, decoded in an isolated worker."""
import asyncio
import logging
import os
import sys
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote

from fastapi import APIRouter, HTTPException, Request, Response
from starlette.requests import ClientDisconnect

router = APIRouter()
logger = logging.getLogger(__name__)
MIB = 1024 * 1024
UPLOAD_LIMITS = {".dxf": 8 * MIB, ".dwg": 8 * MIB, ".dwf": 32 * MIB, ".dwfx": 32 * MIB}
TIMEOUT = 45
slots = asyncio.Semaphore(2)
BACKEND_DIR = Path(__file__).resolve().parents[4]


@asynccontextmanager
async def reader_slot():
    # Allow a superseded upload a moment to release its worker.
    try:
        await asyncio.wait_for(slots.acquire(), timeout=1)
    except asyncio.TimeoutError:
        raise HTTPException(429, "Both drawing readers are busy. Try again shortly.", headers={"Retry-After": "3"})
    try:
        yield
    finally:
        slots.release()


def upload_limit(extension: str) -> int:
    if extension not in UPLOAD_LIMITS:
        raise HTTPException(415, "Choose a DXF, DWG, DWF or DWFx drawing.")
    return UPLOAD_LIMITS[extension]


def size_error(limit: int):
    return HTTPException(413, f"This drawing exceeds the {limit // MIB} MiB upload limit.")


def geometry_response(data: bytes):
    return Response(content=data, media_type="application/json", headers={"Cache-Control": "no-store"})


async def parse_in_worker(path: Path) -> bytes:
    # Keep worker output and cache isolated, including simultaneous opens of a saved drawing.
    with TemporaryDirectory(prefix="cad-worker-") as directory:
        output = Path(directory) / "geometry.json"
        with output.open("wb") as stream:
            process = await asyncio.create_subprocess_exec(
                sys.executable, "-m", "app.cad_worker", str(path.resolve()),
                cwd=BACKEND_DIR, stdout=stream,
                env={**os.environ, "XDG_CACHE_HOME": directory, "OPENBLAS_NUM_THREADS": "1"},
            )
            try:
                code = await asyncio.wait_for(process.wait(), timeout=TIMEOUT)
            except asyncio.TimeoutError:
                raise HTTPException(422, f"Drawing exceeded the {TIMEOUT}-second processing limit. Export fewer layers or simplify curves.")
            finally:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
        if code == 2:
            raise HTTPException(422, output.read_text(encoding="utf-8")[:500])
        if code != 0:
            logger.error("CAD worker exited with status %s", code)
            raise HTTPException(422, "The reader could not finish this drawing. Open it in CAD and export the required layers as DXF.")
        return output.read_bytes()


async def parse_for_request(path: Path, request: Request) -> bytes:
    worker = asyncio.create_task(parse_in_worker(path))
    try:
        while True:
            done, _ = await asyncio.wait({worker}, timeout=.25)
            if done:
                return worker.result()
            if await request.is_disconnected():
                raise HTTPException(499, "Drawing import canceled.")
    finally:
        if not worker.done():
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker


@router.post("/parse", response_class=Response)
async def parse_drawing(request: Request):
    """Send raw drawing bytes with a percent-encoded X-Filename header."""
    extension = Path(unquote(request.headers.get("x-filename", ""))).suffix.lower()
    limit = upload_limit(extension)
    length = request.headers.get("content-length")
    if length and (not length.isascii() or not length.isdecimal() or len(length) > 19):
        raise HTTPException(400, "Invalid upload length.")
    if length and int(length) > limit:
        raise size_error(limit)
    async with reader_slot():
        with TemporaryDirectory(prefix="cad-import-") as directory:
            path = Path(directory) / ("drawing" + extension)

            async def receive_file():
                total = 0
                with path.open("wb") as saved:
                    async for chunk in request.stream():
                        total += len(chunk)
                        if total > limit:
                            raise size_error(limit)
                        saved.write(chunk)
                if not total:
                    raise HTTPException(400, "This drawing is empty. Export it again and retry.")

            try:
                await asyncio.wait_for(receive_file(), timeout=60)
            except ClientDisconnect:
                raise HTTPException(499, "Drawing upload canceled.")
            except asyncio.TimeoutError:
                raise HTTPException(408, "The upload timed out. Please try again.")
            return geometry_response(await parse_for_request(path, request))
