from sqlalchemy import Column, String, Integer, Float, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base

class AIAnalysis(Base):
    __tablename__ = "ai_analysis"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    overall_score = Column(Integer, default=80)
    space_score = Column(Integer, default=85)
    material_score = Column(Integer, default=78)
    consistency_score = Column(Integer, default=82)
    cost_score = Column(Integer, default=80)
    
    summary = Column(Text, nullable=True)
    observations = Column(JSON, nullable=True)

    project = relationship("Project", back_populates="ai_analysis")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    severity = Column(String, default="Medium") # High, Medium, Low
    category = Column(String, default="Space Optimization") # Space Optimization, Material Optimization, Structural Observation, Cost Optimization, Design Consistency
    title = Column(String, nullable=False)
    recommendation = Column(Text, nullable=False)
    explanation = Column(Text, nullable=True)

    project = relationship("Project", back_populates="recommendations")
