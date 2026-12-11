from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any
from app.core.database import get_db
from app.models.project import Project
from app.services.timeline_engine import ConstructionTimelineEngine

router = APIRouter()

@router.get("/{project_id}/timeline")
def get_project_timeline(
    project_id: str,
    mode: Optional[str] = Query("standard", regex="^(standard|fast|monsoon)$"),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    timeline_data = ConstructionTimelineEngine.calculate_timeline(
        db=db,
        project_id=project_id,
        mode=mode
    )
    return timeline_data
