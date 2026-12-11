from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.core.config import settings
from app.core.database import engine, Base
from app.api.v1.api import api_router

# Create database tables if they do not exist
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Dense CAD layers contain many repeated numeric coordinates.
app.add_middleware(GZipMiddleware, minimum_size=4096, compresslevel=1)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "message": "AI-Based DWF Reader & 3D Cost Estimator API Server",
        "version": settings.VERSION,
        "docs": "/docs"
    }


# The packaged workspace can run with just the local CAD service.
studio_dir = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@app.get("/studio/", include_in_schema=False)
def studio():
    index = studio_dir / "index.html"
    if index.is_file():
        return FileResponse(index)
    return RedirectResponse("http://127.0.0.1:5173/")


if studio_dir.is_dir():
    app.mount("/", StaticFiles(directory=studio_dir), name="studio-assets")
