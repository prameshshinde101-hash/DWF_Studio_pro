from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.api.v1.dependencies import require_project
from app.core.database import get_db
from app.models.analysis import AIAnalysis, Recommendation
from app.schemas.analysis import AIAnalysisResponse, RecommendationResponse
from app.services.ai_service import AIService

router = APIRouter(dependencies=[Depends(require_project)])

@router.post("/{project_id}/analyze", response_model=AIAnalysisResponse)
def trigger_ai_analysis(project_id: str, db: Session = Depends(get_db)):
    ai_record = AIService.analyze_project(db, project_id)
    recs = db.query(Recommendation).filter(Recommendation.project_id == project_id).all()
    
    return AIAnalysisResponse(
        id=ai_record.id,
        project_id=ai_record.project_id,
        overall_score=ai_record.overall_score,
        space_score=ai_record.space_score,
        material_score=ai_record.material_score,
        consistency_score=ai_record.consistency_score,
        cost_score=ai_record.cost_score,
        summary=ai_record.summary,
        observations=ai_record.observations,
        recommendations=recs
    )

@router.get("/{project_id}/analysis", response_model=AIAnalysisResponse)
def get_ai_analysis(project_id: str, db: Session = Depends(get_db)):
    ai_record = db.query(AIAnalysis).filter(AIAnalysis.project_id == project_id).first()
    if not ai_record:
        ai_record = AIService.analyze_project(db, project_id)

    recs = db.query(Recommendation).filter(Recommendation.project_id == project_id).all()

    return AIAnalysisResponse(
        id=ai_record.id,
        project_id=ai_record.project_id,
        overall_score=ai_record.overall_score,
        space_score=ai_record.space_score,
        material_score=ai_record.material_score,
        consistency_score=ai_record.consistency_score,
        cost_score=ai_record.cost_score,
        summary=ai_record.summary,
        observations=ai_record.observations,
        recommendations=recs
    )

@router.get("/{project_id}/recommendations", response_model=List[RecommendationResponse])
def get_recommendations(project_id: str, db: Session = Depends(get_db)):
    recs = db.query(Recommendation).filter(Recommendation.project_id == project_id).all()
    return recs
