from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    building_type: Optional[str] = "Residential"
    location: Optional[str] = "Pune"
    quality_level: Optional[str] = "Standard"
    num_floors: Optional[int] = 2
    total_area: Optional[float] = 0.0

class ProjectCreate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: str
    status: str
    is_demo: int
    created_at: datetime
    element_count: Optional[int] = 0
    estimated_cost: Optional[float] = 0.0

    class Config:
        from_attributes = True

class DashboardOverview(BaseModel):
    total_projects: int
    files_processed: int
    total_construction_value: float # INR ₹
    design_issues_count: int
    recent_projects: List[ProjectResponse]
