from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base

class Project(Base):
    __tablename__ = "projects"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    building_type = Column(String, default="Residential")
    location = Column(String, default="Pune")
    quality_level = Column(String, default="Standard")
    num_floors = Column(Integer, default=2)
    total_area = Column(Float, default=0.0) # in sq. meters
    status = Column(String, default="Completed") # Processing, Completed, Failed
    is_demo = Column(Integer, default=0) # 1 if demo project
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    files = relationship("UploadedFile", back_populates="project", cascade="all, delete-orphan")
    elements = relationship("DesignElement", back_populates="project", cascade="all, delete-orphan")
    rooms = relationship("Room", back_populates="project", cascade="all, delete-orphan")
    material_prices = relationship("MaterialPrice", back_populates="project", cascade="all, delete-orphan")
    quantity_estimates = relationship("QuantityEstimate", back_populates="project", cascade="all, delete-orphan")
    cost_estimates = relationship("CostEstimate", back_populates="project", cascade="all, delete-orphan")
    ai_analysis = relationship("AIAnalysis", back_populates="project", cascade="all, delete-orphan")
    recommendations = relationship("Recommendation", back_populates="project", cascade="all, delete-orphan")


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_size = Column(Integer, default=0)
    file_format = Column(String, default=".dwf")
    status = Column(String, default="Processed")
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="files")
