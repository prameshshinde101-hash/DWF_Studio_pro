from sqlalchemy import Column, String, Integer, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base

class MaterialPrice(Base):
    __tablename__ = "material_prices"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=True) # Null for global default rates
    material_name = Column(String, nullable=False, index=True) # Cement, Steel, Concrete, etc.
    unit = Column(String, nullable=False) # bag, kg, m3, sq.m, etc.
    base_rate = Column(Float, nullable=False) # Rate in INR (₹)
    category = Column(String, default="Structural")

    project = relationship("Project", back_populates="material_prices")


class QuantityEstimate(Base):
    __tablename__ = "quantity_estimates"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    material_name = Column(String, nullable=False)
    category = Column(String, default="Structural")
    quantity = Column(Float, nullable=False)
    unit = Column(String, nullable=False)
    formula = Column(String, nullable=True)

    project = relationship("Project", back_populates="quantity_estimates")


class CostEstimate(Base):
    __tablename__ = "cost_estimates"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    material_cost = Column(Float, default=0.0) # INR ₹
    labour_cost = Column(Float, default=0.0) # INR ₹
    equipment_cost = Column(Float, default=0.0) # INR ₹
    misc_cost = Column(Float, default=0.0) # INR ₹
    total_cost = Column(Float, default=0.0) # INR ₹
    cost_per_sqft = Column(Float, default=0.0) # INR ₹ / sq.ft
    
    location_factor = Column(Float, default=1.0)
    quality_factor = Column(Float, default=1.0)
    
    category_breakdown = Column(JSON, nullable=True) # { "Civil": X, "Concrete": Y, ... }

    project = relationship("Project", back_populates="cost_estimates")
