from pydantic import BaseModel
from typing import Optional, Dict, Any, List

class MaterialPriceUpdate(BaseModel):
    material_name: str
    unit: str
    base_rate: float
    category: Optional[str] = "Structural"

class MaterialPriceResponse(BaseModel):
    id: str
    project_id: Optional[str] = None
    material_name: str
    unit: str
    base_rate: float
    category: str

    class Config:
        from_attributes = True

class QuantityEstimateResponse(BaseModel):
    id: str
    project_id: str
    material_name: str
    category: str
    quantity: float
    unit: str
    formula: Optional[str] = None

    class Config:
        from_attributes = True

class CostCalculationRequest(BaseModel):
    location: Optional[str] = "Pune"
    construction_type: Optional[str] = "Residential"
    quality_level: Optional[str] = "Standard"

class CostEstimateResponse(BaseModel):
    id: str
    project_id: str
    material_cost: float
    labour_cost: float
    equipment_cost: float
    misc_cost: float
    total_cost: float
    cost_per_sqft: float
    location_factor: float
    quality_factor: float
    category_breakdown: Optional[Dict[str, float]] = None

    class Config:
        from_attributes = True
