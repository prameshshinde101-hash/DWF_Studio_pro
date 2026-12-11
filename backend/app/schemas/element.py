from pydantic import BaseModel
from typing import Optional, Dict, Any, List

class DesignElementResponse(BaseModel):
    id: str
    project_id: str
    element_id: str
    name: str
    element_type: str
    floor_level: str
    start_x: float
    start_y: float
    start_z: float
    end_x: float
    end_y: float
    end_z: float
    length: float
    width: float
    height: float
    thickness: float
    area: float
    volume: float
    material: str
    color: str
    extra_properties: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

class RoomResponse(BaseModel):
    id: str
    project_id: str
    room_id: str
    name: str
    floor_level: str
    area: float
    length: float
    width: float
    height: float
    room_type: str

    class Config:
        from_attributes = True

class ThreeDDataResponse(BaseModel):
    project_id: str
    project_name: str
    units: str = "meters"
    elements: List[DesignElementResponse]
    rooms: List[RoomResponse]
