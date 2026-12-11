from pydantic import BaseModel
from typing import Optional, List, Dict, Any

class RecommendationResponse(BaseModel):
    id: str
    project_id: str
    severity: str
    category: str
    title: str
    recommendation: str
    explanation: Optional[str] = None

    class Config:
        from_attributes = True

class AIAnalysisResponse(BaseModel):
    id: str
    project_id: str
    overall_score: int
    space_score: int
    material_score: int
    consistency_score: int
    cost_score: int
    summary: Optional[str] = None
    observations: Optional[List[Dict[str, Any]]] = None
    recommendations: List[RecommendationResponse] = []

    class Config:
        from_attributes = True
