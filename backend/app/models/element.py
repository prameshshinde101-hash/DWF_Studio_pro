from sqlalchemy import Column, String, Integer, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base

class DesignElement(Base):
    __tablename__ = "design_elements"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    element_id = Column(String, nullable=False, index=True) # e.g. wall_001
    name = Column(String, nullable=False) # e.g. Exterior Brick Wall
    element_type = Column(String, nullable=False, index=True) # wall, column, beam, floor, door, window
    floor_level = Column(String, default="Ground Floor") # Ground Floor, First Floor, etc.
    
    # 3D spatial coordinates & dimensions (in meters)
    start_x = Column(Float, default=0.0)
    start_y = Column(Float, default=0.0)
    start_z = Column(Float, default=0.0)
    end_x = Column(Float, default=0.0)
    end_y = Column(Float, default=0.0)
    end_z = Column(Float, default=0.0)
    
    length = Column(Float, default=0.0)
    width = Column(Float, default=0.0)
    height = Column(Float, default=0.0)
    thickness = Column(Float, default=0.0)
    
    area = Column(Float, default=0.0) # sq meters
    volume = Column(Float, default=0.0) # cu meters
    material = Column(String, default="Concrete")
    color = Column(String, default="#888888")
    
    extra_properties = Column(JSON, nullable=True)

    project = relationship("Project", back_populates="elements")


class Room(Base):
    __tablename__ = "rooms"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    room_id = Column(String, nullable=False)
    name = Column(String, nullable=False) # e.g. Living Room
    floor_level = Column(String, default="Ground Floor")
    area = Column(Float, default=0.0) # sq. meters
    length = Column(Float, default=0.0)
    width = Column(Float, default=0.0)
    height = Column(Float, default=0.0)
    room_type = Column(String, default="Residential")

    project = relationship("Project", back_populates="rooms")
