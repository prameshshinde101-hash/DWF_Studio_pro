import uuid
import gzip
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlencode
from fastapi.responses import RedirectResponse
from sqlalchemy import func
from app.models.analysis import Recommendation
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.core.config import settings
from app.models.project import Project, UploadedFile
from app.models.element import DesignElement
from app.models.cost import CostEstimate
from app.schemas.project import ProjectResponse, DashboardOverview, ProjectCreate
from app.services.demo_service import DemoProjectService
from app.services.dwf_parser import DWFParserService
from app.api.v1.dependencies import require_project
from app.api.v1.endpoints import cad
from starlette.concurrency import run_in_threadpool

router = APIRouter()

def save_geometry(path: Path, geometry: bytes):
    path.write_bytes(gzip.compress(geometry, compresslevel=1, mtime=0))

def save_upload(file: UploadFile, path: Path, limit: int = 32 * 1024 * 1024) -> int:
    stored = 0
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("wb") as target:
            while chunk := file.file.read(256 * 1024):
                stored += len(chunk)
                if stored > limit:
                    raise cad.size_error(limit)
                target.write(chunk)
        return stored
    except BaseException:
        path.unlink(missing_ok=True)
        raise

@router.get("/overview", response_model=DashboardOverview)
def get_dashboard_overview(db: Session = Depends(get_db)):
    # Auto initialize demo project if database is empty
    if db.query(Project.id).first() is None:
        DemoProjectService.create_demo_project(db)
    total_projects = db.query(Project).count()
    files_processed = db.query(UploadedFile).count()
    total_val = db.query(func.sum(CostEstimate.total_cost)).scalar() or 0.0
    design_issues_count = db.query(Recommendation).count()
    element_counts = db.query(
        DesignElement.project_id, func.count().label("n")
    ).group_by(DesignElement.project_id).subquery()
    rows = (db.query(Project, element_counts.c.n, CostEstimate.total_cost)
            .outerjoin(element_counts, element_counts.c.project_id == Project.id)
            .outerjoin(CostEstimate, CostEstimate.project_id == Project.id)
            .order_by(Project.created_at.desc()).limit(10))
    recent_projects_resp = []
    for p, elem_cnt, cost in rows:
        recent_projects_resp.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                description=p.description,
                building_type=p.building_type,
                location=p.location,
                quality_level=p.quality_level,
                num_floors=p.num_floors,
                total_area=p.total_area,
                status=p.status,
                is_demo=p.is_demo,
                created_at=p.created_at,
                element_count=elem_cnt or 0,
                estimated_cost=cost or 0.0
            )
        )

    return DashboardOverview(
        total_projects=total_projects,
        files_processed=files_processed,
        total_construction_value=round(total_val, 2),
        design_issues_count=design_issues_count,
        recent_projects=recent_projects_resp
    )

@router.post("/demo", response_model=ProjectResponse)
def trigger_demo_project(db: Session = Depends(get_db)):
    demo = DemoProjectService.create_demo_project(db)
    elem_cnt = db.query(DesignElement).filter(DesignElement.project_id == demo.id).count()
    cost_rec = db.query(CostEstimate).filter(CostEstimate.project_id == demo.id).first()
    return ProjectResponse(
        id=demo.id,
        name=demo.name,
        description=demo.description,
        building_type=demo.building_type,
        location=demo.location,
        quality_level=demo.quality_level,
        num_floors=demo.num_floors,
        total_area=demo.total_area,
        status=demo.status,
        is_demo=demo.is_demo,
        created_at=demo.created_at,
        element_count=elem_cnt,
        estimated_cost=cost_rec.total_cost if cost_rec else 0.0
    )

@router.get("/", response_model=List[ProjectResponse])
def list_projects(db: Session = Depends(get_db)):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    res = []
    for p in projects:
        elem_cnt = db.query(DesignElement).filter(DesignElement.project_id == p.id).count()
        cost_rec = db.query(CostEstimate).filter(CostEstimate.project_id == p.id).first()
        res.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                description=p.description,
                building_type=p.building_type,
                location=p.location,
                quality_level=p.quality_level,
                num_floors=p.num_floors,
                total_area=p.total_area,
                status=p.status,
                is_demo=p.is_demo,
                created_at=p.created_at,
                element_count=elem_cnt,
                estimated_cost=cost_rec.total_cost if cost_rec else 0.0
            )
        )
    return res

@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: str, db: Session = Depends(get_db)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    
    elem_cnt = db.query(DesignElement).filter(DesignElement.project_id == p.id).count()
    cost_rec = db.query(CostEstimate).filter(CostEstimate.project_id == p.id).first()
    return ProjectResponse(
        id=p.id,
        name=p.name,
        description=p.description,
        building_type=p.building_type,
        location=p.location,
        quality_level=p.quality_level,
        num_floors=p.num_floors,
        total_area=p.total_area,
        status=p.status,
        is_demo=p.is_demo,
        created_at=p.created_at,
        element_count=elem_cnt,
        estimated_cost=cost_rec.total_cost if cost_rec else 0.0
    )

@router.post("/validate")
def validate_dwf_file(
    file: UploadFile = File(...)
):
    """
    Validation Pre-Check Endpoint:
    Inspects CAD file magic bytes and archive structure before starting heavy extraction.
    """
    with NamedTemporaryFile(dir=settings.UPLOAD_DIR, delete=False) as temp:
        path = Path(temp.name)
    try:
        save_upload(file, path)
        return DWFParserService.validate_cad_file(str(path), file.filename or "")
    finally:
        path.unlink(missing_ok=True)

@router.post("/upload")
async def upload_dwf_file(
    request: Request,
    file: UploadFile = File(...),
    building_type: Optional[str] = Form("Residential"),
    location: Optional[str] = Form("Pune"),
    quality_level: Optional[str] = Form("Standard"),
    db: Session = Depends(get_db)
):
    filename = Path((file.filename or "").replace(chr(92), "/")).name
    ext = Path(filename).suffix.lower()
    limit = cad.upload_limit(ext)
    async with cad.reader_slot():
        project_id = "proj_" + uuid.uuid4().hex
        file_id = "file_" + uuid.uuid4().hex
        file_path = Path(settings.UPLOAD_DIR) / (file_id + ext)
        cache_path = file_path.with_suffix(".geometry.json.gz")
        try:
            file_size = await run_in_threadpool(save_upload, file, file_path, limit)
            if not file_size:
                raise HTTPException(400, "This drawing is empty.")
            geometry = await cad.parse_for_request(file_path, request)
            await run_in_threadpool(save_geometry, cache_path, geometry)
            project = Project(id=project_id, name=filename, building_type=building_type,
                              description=f"Drawing geometry imported from {filename}.",
                              location=location, quality_level=quality_level, num_floors=0,
                              total_area=0, status="Imported", is_demo=0)
            project.files.append(UploadedFile(id=file_id, filename=filename, file_path=str(file_path),
                                             file_size=file_size, file_format=ext, status="Processed"))
            db.add(project)
            db.flush()
            response = ProjectResponse.model_validate(project)
            db.commit()
        except BaseException:
            db.rollback()
            file_path.unlink(missing_ok=True)
            cache_path.unlink(missing_ok=True)
            raise
    return {"success": True, "error_code": None, "logs": [], "message": "Drawing imported.", "project": response}


@router.post("/open", include_in_schema=False)
async def open_drawing_page(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db)):
    """A normal HTML form can open a saved drawing in the same browser tab, even from disk."""
    try:
        result = await upload_dwf_file(request, file, "Unspecified", "", "Standard", db)
    except HTTPException as problem:
        query = urlencode({"detail": str(problem.detail), "name": file.filename or "Drawing"})
        return RedirectResponse("/studio/#import-error?" + query, status_code=303)
    return RedirectResponse("/studio/#project/" + result["project"].id, status_code=303)


@router.get("/{project_id}/geometry")
async def get_project_geometry(request: Request, project: Project = Depends(require_project), db: Session = Depends(get_db)):
    if project.is_demo:
        raise HTTPException(409, "Use the demo project's building viewer.")
    source = (db.query(UploadedFile).filter_by(project_id=project.id)
              .order_by(UploadedFile.created_at.desc()).first())
    if not source:
        raise HTTPException(404, "No source drawing is available. Upload the original file to open its geometry.")
    path = Path(source.file_path)
    if not path.is_absolute():
        path = cad.BACKEND_DIR / path
    # Only imports written by the measured-geometry upload path have this cache.
    compressed_cache = path.with_suffix(".geometry.json.gz")
    if project.status == "Imported" and compressed_cache.is_file():
        def read_geometry():
            with gzip.open(compressed_cache, "rb") as cache:
                return cache.read()
        return cad.geometry_response(await run_in_threadpool(read_geometry))
    cache_path = path.with_suffix(".geometry.json")
    if project.status == "Imported" and cache_path.is_file():
        return cad.geometry_response(await run_in_threadpool(cache_path.read_bytes))
    if not path.is_file():
        raise HTTPException(404, "The saved drawing is missing. Upload the original file to open its geometry.")
    limit = cad.upload_limit(path.suffix.lower())
    if path.stat().st_size > limit:
        raise cad.size_error(limit)
    async with cad.reader_slot():
        return cad.geometry_response(await cad.parse_for_request(path, request))
