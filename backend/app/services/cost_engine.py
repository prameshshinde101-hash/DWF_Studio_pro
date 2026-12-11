from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models.element import DesignElement, Room
from app.models.cost import MaterialPrice, QuantityEstimate, CostEstimate

class CostEstimationEngine:
    """
    Quantity Takeoff & Construction Cost Estimation Engine.
    Uses physical formulas on 3D building elements and applies location/quality rate sheets in INR (₹).
    """

    DEFAULT_RATES = [
        {"material_name": "Ready-Mix Concrete (M25 Grade)", "unit": "m³", "base_rate": 6500.0, "category": "Structural Concrete"},
        {"material_name": "Fe500 TMT Steel Reinforcement", "unit": "kg", "base_rate": 70.0, "category": "Structural Steel"},
        {"material_name": "Fly-Ash Brick / AAC Blocks", "unit": "blocks", "base_rate": 45.0, "category": "Masonry"},
        {"material_name": "PPC Cement", "unit": "bag", "base_rate": 450.0, "category": "Binding Agent"},
        {"material_name": "Crushed Sand / River Sand", "unit": "ton", "base_rate": 1800.0, "category": "Aggregates"},
        {"material_name": "Premium Interior & Exterior Paint", "unit": "liter", "base_rate": 350.0, "category": "Finishing"},
        {"material_name": "Vitrified Tile Flooring", "unit": "sq.m", "base_rate": 1200.0, "category": "Finishing"},
        {"material_name": "Teak Wood & Timber Doors", "unit": "unit", "base_rate": 18000.0, "category": "Doors & Windows"},
        {"material_name": "Toughened Double Glazed Windows", "unit": "unit", "base_rate": 12000.0, "category": "Doors & Windows"}
    ]

    LOCATION_MULTIPLIERS = {
        "Pune": 1.0,
        "Mumbai": 1.25,
        "Delhi NCR": 1.15,
        "Bengaluru": 1.10,
        "Hyderabad": 1.05,
        "Chennai": 1.08,
        "Tier-2 City": 0.90
    }

    QUALITY_MULTIPLIERS = {
        "Standard": 1.0,
        "Premium": 1.35,
        "Luxury": 1.75
    }

    @staticmethod
    def calculate_project_cost(
        db: Session,
        project_id: str,
        location: str = "Pune",
        construction_type: str = "Residential",
        quality_level: str = "Standard"
    ) -> CostEstimate:
        elements = db.query(DesignElement).filter(DesignElement.project_id == project_id).all()
        rooms = db.query(Room).filter(Room.project_id == project_id).all()

        # 1. Physical Calculations from 3D Elements
        total_concrete_vol = 0.0
        total_wall_vol = 0.0
        total_wall_area = 0.0
        door_count = 0
        window_count = 0

        for elem in elements:
            if elem.element_type in ["column", "beam", "floor"]:
                total_concrete_vol += elem.volume
            elif elem.element_type == "wall":
                total_wall_vol += elem.volume
                total_wall_area += elem.area
            elif elem.element_type == "door":
                door_count += 1
            elif elem.element_type == "window":
                window_count += 1

        total_usable_floor_area = sum(r.area for r in rooms) if rooms else 150.0

        # Derived Quantities
        steel_kg = total_concrete_vol * 85.0 # ~85 kg steel per m3 concrete
        bricks_count = total_wall_vol * 450.0 # ~450 standard bricks or equivalent blocks per m3
        cement_bags = (total_concrete_vol * 7.5) + (total_wall_vol * 2.5) # bags
        sand_tons = (total_concrete_vol * 0.45) + (total_wall_vol * 0.2)
        paint_liters = (total_wall_area * 2.0 + total_usable_floor_area) * 0.25 # liters
        flooring_sqm = total_usable_floor_area

        # Delete existing quantity estimates for this project
        db.query(QuantityEstimate).filter(QuantityEstimate.project_id == project_id).delete()

        q_records = [
            QuantityEstimate(id=f"q_{project_id}_0", project_id=project_id, material_name="Ready-Mix Concrete (M25 Grade)", category="Structural Concrete", quantity=round(total_concrete_vol, 2), unit="m³", formula="Sum of Column, Beam, and Slab volumes"),
            QuantityEstimate(id=f"q_{project_id}_1", project_id=project_id, material_name="Fe500 TMT Steel Reinforcement", category="Structural Steel", quantity=round(steel_kg, 2), unit="kg", formula="85 kg steel reinforcement per m³ concrete"),
            QuantityEstimate(id=f"q_{project_id}_2", project_id=project_id, material_name="Fly-Ash Brick / AAC Blocks", category="Masonry", quantity=round(bricks_count, 0), unit="blocks", formula="450 blocks per m³ wall volume"),
            QuantityEstimate(id=f"q_{project_id}_3", project_id=project_id, material_name="PPC Cement", category="Binding Agent", quantity=round(cement_bags, 1), unit="bag", formula="7.5 bags/m³ concrete + 2.5 bags/m³ masonry"),
            QuantityEstimate(id=f"q_{project_id}_4", project_id=project_id, material_name="Crushed Sand / River Sand", category="Aggregates", quantity=round(sand_tons, 1), unit="ton", formula="Mortar & concrete aggregate ratio"),
            QuantityEstimate(id=f"q_{project_id}_5", project_id=project_id, material_name="Premium Interior & Exterior Paint", category="Finishing", quantity=round(paint_liters, 1), unit="liter", formula="Paintable wall surface area"),
            QuantityEstimate(id=f"q_{project_id}_6", project_id=project_id, material_name="Vitrified Tile Flooring", category="Finishing", quantity=round(flooring_sqm, 2), unit="sq.m", formula="Net room usable floor area"),
            QuantityEstimate(id=f"q_{project_id}_7", project_id=project_id, material_name="Teak Wood & Timber Doors", category="Doors & Windows", quantity=float(door_count or 6), unit="unit", formula="Count of extracted door frames"),
            QuantityEstimate(id=f"q_{project_id}_8", project_id=project_id, material_name="Toughened Double Glazed Windows", category="Doors & Windows", quantity=float(window_count or 8), unit="unit", formula="Count of extracted window openings")
        ]
        for q in q_records:
            db.add(q)

        # Rate calculations with multipliers
        loc_mult = CostEstimationEngine.LOCATION_MULTIPLIERS.get(location, 1.0)
        qual_mult = CostEstimationEngine.QUALITY_MULTIPLIERS.get(quality_level, 1.0)
        combined_mult = loc_mult * qual_mult

        mat_cost = (
            (total_concrete_vol * 6500.0) +
            (steel_kg * 70.0) +
            (bricks_count * 45.0) +
            (cement_bags * 450.0) +
            (sand_tons * 1800.0) +
            (paint_liters * 350.0) +
            (flooring_sqm * 1200.0) +
            ((door_count or 6) * 18000.0) +
            ((window_count or 8) * 12000.0)
        ) * combined_mult

        labour_cost = mat_cost * 0.35 # ~35% of material cost for skilled labour
        equipment_cost = mat_cost * 0.08 # ~8% shuttering & machinery
        misc_cost = mat_cost * 0.05 # ~5% contingencies

        total_cost = mat_cost + labour_cost + equipment_cost + misc_cost
        
        total_sqft = (total_usable_floor_area or 200.0) * 10.7639
        cost_per_sqft = total_cost / total_sqft if total_sqft > 0 else 1650.0

        category_breakdown = {
            "Civil & RCC Frame Work": round(mat_cost * 0.40, 2),
            "Brickwork & Masonry": round(mat_cost * 0.18, 2),
            "Flooring & Tiling": round(mat_cost * 0.12, 2),
            "Electrical & Plumbing": round(mat_cost * 0.12, 2),
            "Doors & Windows": round(mat_cost * 0.10, 2),
            "Painting & Finishes": round(mat_cost * 0.08, 2)
        }

        # Update or create CostEstimate record
        existing_cost = db.query(CostEstimate).filter(CostEstimate.project_id == project_id).first()
        if existing_cost:
            existing_cost.material_cost = round(mat_cost, 2)
            existing_cost.labour_cost = round(labour_cost, 2)
            existing_cost.equipment_cost = round(equipment_cost, 2)
            existing_cost.misc_cost = round(misc_cost, 2)
            existing_cost.total_cost = round(total_cost, 2)
            existing_cost.cost_per_sqft = round(cost_per_sqft, 2)
            existing_cost.location_factor = loc_mult
            existing_cost.quality_factor = qual_mult
            existing_cost.category_breakdown = category_breakdown
            cost_rec = existing_cost
        else:
            cost_rec = CostEstimate(
                id=f"cost_{project_id}",
                project_id=project_id,
                material_cost=round(mat_cost, 2),
                labour_cost=round(labour_cost, 2),
                equipment_cost=round(equipment_cost, 2),
                misc_cost=round(misc_cost, 2),
                total_cost=round(total_cost, 2),
                cost_per_sqft=round(cost_per_sqft, 2),
                location_factor=loc_mult,
                quality_factor=qual_mult,
                category_breakdown=category_breakdown
            )
            db.add(cost_rec)

        db.commit()
        db.refresh(cost_rec)
        return cost_rec
