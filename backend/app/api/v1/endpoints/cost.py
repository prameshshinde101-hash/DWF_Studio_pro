from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.api.v1.dependencies import require_project
from app.core.database import get_db
from app.models.cost import QuantityEstimate, CostEstimate, MaterialPrice
from app.schemas.cost import (
    QuantityEstimateResponse, CostEstimateResponse,
    CostCalculationRequest, MaterialPriceResponse, MaterialPriceUpdate
)
from app.services.cost_engine import CostEstimationEngine

router = APIRouter()
project_required = [Depends(require_project)]

@router.get("/{project_id}/quantities", response_model=List[QuantityEstimateResponse], dependencies=project_required)
def get_quantity_estimates(project_id: str, db: Session = Depends(get_db)):
    quantities = db.query(QuantityEstimate).filter(QuantityEstimate.project_id == project_id).all()
    if not quantities:
        CostEstimationEngine.calculate_project_cost(db, project_id)
        quantities = db.query(QuantityEstimate).filter(QuantityEstimate.project_id == project_id).all()
    return quantities

@router.post("/{project_id}/estimate-cost", response_model=CostEstimateResponse, dependencies=project_required)
def estimate_project_cost(
    project_id: str,
    req: CostCalculationRequest,
    db: Session = Depends(get_db)
):
    cost_rec = CostEstimationEngine.calculate_project_cost(
        db=db,
        project_id=project_id,
        location=req.location or "Pune",
        construction_type=req.construction_type or "Residential",
        quality_level=req.quality_level or "Standard"
    )
    return cost_rec

@router.get("/{project_id}/cost-estimate", response_model=CostEstimateResponse, dependencies=project_required)
def get_cost_estimate(project_id: str, db: Session = Depends(get_db)):
    cost_rec = db.query(CostEstimate).filter(CostEstimate.project_id == project_id).first()
    if not cost_rec:
        cost_rec = CostEstimationEngine.calculate_project_cost(db, project_id)
    return cost_rec

@router.get("/rates", response_model=List[MaterialPriceResponse])
def get_default_material_rates(db: Session = Depends(get_db)):
    rates = db.query(MaterialPrice).filter(MaterialPrice.project_id == None).all()
    if not rates:
        for item in CostEstimationEngine.DEFAULT_RATES:
            mp = MaterialPrice(
                id=f"rate_{item['material_name'].lower().replace(' ', '_')[:10]}",
                material_name=item['material_name'],
                unit=item['unit'],
                base_rate=item['base_rate'],
                category=item['category']
            )
            db.add(mp)
        db.commit()
        rates = db.query(MaterialPrice).filter(MaterialPrice.project_id == None).all()
    return rates
