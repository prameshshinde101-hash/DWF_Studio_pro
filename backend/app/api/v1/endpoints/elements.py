from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.api.v1.dependencies import require_project
from app.core.database import get_db
from app.models.project import Project
from app.models.element import DesignElement, Room
from app.schemas.element import DesignElementResponse, RoomResponse, ThreeDDataResponse

router = APIRouter()

@router.get("/{project_id}/elements", response_model=List[DesignElementResponse], dependencies=[Depends(require_project)])
def get_project_elements(project_id: str, db: Session = Depends(get_db)):
    elements = db.query(DesignElement).filter(DesignElement.project_id == project_id).all()
    return elements

@router.get("/{project_id}/3d-data", response_model=ThreeDDataResponse)
def get_project_3d_data(project: Project = Depends(require_project), db: Session = Depends(get_db)):
    if project.status == "Imported" and not project.is_demo:
        raise HTTPException(409, "Open this project's source model using its /geometry endpoint.")
    project_id = project.id

    elements = db.query(DesignElement).filter(DesignElement.project_id == project_id).all()
    rooms = db.query(Room).filter(Room.project_id == project_id).all()

    return ThreeDDataResponse(
        project_id=project.id,
        project_name=project.name,
        units="meters",
        elements=elements,
        rooms=rooms
    )
