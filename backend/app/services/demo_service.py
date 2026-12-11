import uuid
from sqlalchemy.orm import Session
from app.models.project import Project, UploadedFile
from app.models.element import DesignElement, Room
from app.models.cost import MaterialPrice, QuantityEstimate, CostEstimate
from app.models.analysis import AIAnalysis, Recommendation

class DemoProjectService:
    """
    Creates and populates the complete 'Modern 2-Storey Residential Villa' demo project.
    """

    @staticmethod
    def create_demo_project(db: Session) -> Project:
        # Check if demo project already exists
        existing_demo = db.query(Project).filter(Project.is_demo == 1).first()
        if existing_demo:
            return existing_demo

        project_id = f"demo_project_{uuid.uuid4().hex[:8]}"
        
        # 1. Project metadata
        demo_project = Project(
            id=project_id,
            name="Modern 2-Storey Residential Villa",
            description="Sample architectural drawing of a modern 2-storey villa with 4 bedrooms, open dining living area, roof terrace, and structural reinforced concrete frames.",
            building_type="Residential Villa",
            location="Pune",
            quality_level="Standard",
            num_floors=2,
            total_area=240.0, # sq. meters (approx 2,580 sq.ft)
            status="Completed",
            is_demo=1
        )
        db.add(demo_project)

        # 2. Uploaded file representation
        demo_file = UploadedFile(
            id=f"file_{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            filename="modern_villa_architectural_plan.dwf",
            file_path="/data/demo/modern_villa_architectural_plan.dwf",
            file_size=2450000, # ~2.45 MB
            file_format=".dwf",
            status="Processed"
        )
        db.add(demo_file)

        # 3. Design Elements (Ground Floor + First Floor Structural Frames & Openings)
        elements_data = [
            # GROUND FLOOR PERIMETER WALLS
            {
                "element_id": "wall_g01", "name": "North Exterior Wall (GF)", "element_type": "wall", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 0.0, "start_z": -5.0, "end_x": 6.0, "end_y": 3.0, "end_z": -5.0,
                "length": 12.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 36.0, "volume": 8.28,
                "material": "AAC Blocks / Brick Masonry", "color": "#94a3b8"
            },
            {
                "element_id": "wall_g02", "name": "South Exterior Wall (GF)", "element_type": "wall", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 0.0, "start_z": 5.0, "end_x": 6.0, "end_y": 3.0, "end_z": 5.0,
                "length": 12.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 36.0, "volume": 8.28,
                "material": "AAC Blocks / Brick Masonry", "color": "#94a3b8"
            },
            {
                "element_id": "wall_g03", "name": "West Exterior Wall (GF)", "element_type": "wall", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 0.0, "start_z": -5.0, "end_x": -6.0, "end_y": 3.0, "end_z": 5.0,
                "length": 10.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 30.0, "volume": 6.9,
                "material": "AAC Blocks / Brick Masonry", "color": "#94a3b8"
            },
            {
                "element_id": "wall_g04", "name": "East Exterior Wall (GF)", "element_type": "wall", "floor_level": "Ground Floor",
                "start_x": 6.0, "start_y": 0.0, "start_z": -5.0, "end_x": 6.0, "end_y": 3.0, "end_z": 5.0,
                "length": 10.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 30.0, "volume": 6.9,
                "material": "AAC Blocks / Brick Masonry", "color": "#94a3b8"
            },
            {
                "element_id": "wall_g05", "name": "Living Room Partition Wall (GF)", "element_type": "wall", "floor_level": "Ground Floor",
                "start_x": 0.0, "start_y": 0.0, "start_z": -5.0, "end_x": 0.0, "end_y": 3.0, "end_z": 1.0,
                "length": 6.0, "width": 0.15, "height": 3.0, "thickness": 0.15, "area": 18.0, "volume": 2.7,
                "material": "Brick Partition", "color": "#cbd5e1"
            },

            # FIRST FLOOR PERIMETER WALLS
            {
                "element_id": "wall_f01", "name": "North Exterior Wall (1F)", "element_type": "wall", "floor_level": "First Floor",
                "start_x": -6.0, "start_y": 3.3, "start_z": -5.0, "end_x": 6.0, "end_y": 6.3, "end_z": -5.0,
                "length": 12.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 36.0, "volume": 8.28,
                "material": "AAC Blocks / Brick Masonry", "color": "#64748b"
            },
            {
                "element_id": "wall_f02", "name": "South Exterior Wall (1F)", "element_type": "wall", "floor_level": "First Floor",
                "start_x": -6.0, "start_y": 3.3, "start_z": 5.0, "end_x": 6.0, "end_y": 6.3, "end_z": 5.0,
                "length": 12.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 36.0, "volume": 8.28,
                "material": "AAC Blocks / Brick Masonry", "color": "#64748b"
            },
            {
                "element_id": "wall_f03", "name": "West Exterior Wall (1F)", "element_type": "wall", "floor_level": "First Floor",
                "start_x": -6.0, "start_y": 3.3, "start_z": -5.0, "end_x": -6.0, "end_y": 6.3, "end_z": 5.0,
                "length": 10.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 30.0, "volume": 6.9,
                "material": "AAC Blocks / Brick Masonry", "color": "#64748b"
            },
            {
                "element_id": "wall_f04", "name": "East Exterior Wall (1F)", "element_type": "wall", "floor_level": "First Floor",
                "start_x": 6.0, "start_y": 3.3, "start_z": -5.0, "end_x": 6.0, "end_y": 6.3, "end_z": 5.0,
                "length": 10.0, "width": 0.23, "height": 3.0, "thickness": 0.23, "area": 30.0, "volume": 6.9,
                "material": "AAC Blocks / Brick Masonry", "color": "#64748b"
            },

            # STRUCTURAL COLUMNS (RCC M25 Grade)
            {
                "element_id": "col_01", "name": "Column C1 (NW Corner)", "element_type": "column", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 0.0, "start_z": -5.0, "end_x": -6.0, "end_y": 6.3, "end_z": -5.0,
                "length": 0.45, "width": 0.45, "height": 6.3, "thickness": 0.45, "area": 11.34, "volume": 1.27,
                "material": "Reinforced Concrete M25", "color": "#334155"
            },
            {
                "element_id": "col_02", "name": "Column C2 (NE Corner)", "element_type": "column", "floor_level": "Ground Floor",
                "start_x": 6.0, "start_y": 0.0, "start_z": -5.0, "end_x": 6.0, "end_y": 6.3, "end_z": -5.0,
                "length": 0.45, "width": 0.45, "height": 6.3, "thickness": 0.45, "area": 11.34, "volume": 1.27,
                "material": "Reinforced Concrete M25", "color": "#334155"
            },
            {
                "element_id": "col_03", "name": "Column C3 (SW Corner)", "element_type": "column", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 0.0, "start_z": 5.0, "end_x": -6.0, "end_y": 6.3, "end_z": 5.0,
                "length": 0.45, "width": 0.45, "height": 6.3, "thickness": 0.45, "area": 11.34, "volume": 1.27,
                "material": "Reinforced Concrete M25", "color": "#334155"
            },
            {
                "element_id": "col_04", "name": "Column C4 (SE Corner)", "element_type": "column", "floor_level": "Ground Floor",
                "start_x": 6.0, "start_y": 0.0, "start_z": 5.0, "end_x": 6.0, "end_y": 6.3, "end_z": 5.0,
                "length": 0.45, "width": 0.45, "height": 6.3, "thickness": 0.45, "area": 11.34, "volume": 1.27,
                "material": "Reinforced Concrete M25", "color": "#334155"
            },
            {
                "element_id": "col_05", "name": "Column C5 (Center Spine)", "element_type": "column", "floor_level": "Ground Floor",
                "start_x": 0.0, "start_y": 0.0, "start_z": 0.0, "end_x": 0.0, "end_y": 6.3, "end_z": 0.0,
                "length": 0.45, "width": 0.45, "height": 6.3, "thickness": 0.45, "area": 11.34, "volume": 1.27,
                "material": "Reinforced Concrete M25", "color": "#334155"
            },

            # STRUCTURAL BEAMS (RCC Fe500 TMT Steel)
            {
                "element_id": "beam_b01", "name": "Plinth Tie Beam B1", "element_type": "beam", "floor_level": "Ground Floor",
                "start_x": -6.0, "start_y": 3.0, "start_z": -5.0, "end_x": 6.0, "end_y": 3.3, "end_z": -5.0,
                "length": 12.0, "width": 0.3, "height": 0.3, "thickness": 0.3, "area": 7.2, "volume": 1.08,
                "material": "Structural Steel & RCC Beam", "color": "#1e293b"
            },
            {
                "element_id": "beam_b02", "name": "Roof Perimeter Beam B2", "element_type": "beam", "floor_level": "First Floor",
                "start_x": -6.0, "start_y": 6.0, "start_z": -5.0, "end_x": 6.0, "end_y": 6.3, "end_z": -5.0,
                "length": 12.0, "width": 0.3, "height": 0.3, "thickness": 0.3, "area": 7.2, "volume": 1.08,
                "material": "Structural Steel & RCC Beam", "color": "#1e293b"
            },

            # FLOORS & SLABS
            {
                "element_id": "flr_g01", "name": "Ground Floor Plinth Slab", "element_type": "floor", "floor_level": "Ground Floor",
                "start_x": 0.0, "start_y": -0.15, "start_z": 0.0, "end_x": 0.0, "end_y": 0.0, "end_z": 0.0,
                "length": 12.5, "width": 10.5, "height": 0.15, "thickness": 0.15, "area": 120.0, "volume": 18.0,
                "material": "Concrete PCC Base + Tiles", "color": "#cbd5e1"
            },
            {
                "element_id": "flr_f01", "name": "First Floor RCC Slab", "element_type": "floor", "floor_level": "First Floor",
                "start_x": 0.0, "start_y": 3.0, "start_z": 0.0, "end_x": 0.0, "end_y": 3.15, "end_z": 0.0,
                "length": 12.5, "width": 10.5, "height": 0.15, "thickness": 0.15, "area": 120.0, "volume": 18.0,
                "material": "Reinforced Concrete M25 Slab", "color": "#94a3b8"
            },
            {
                "element_id": "flr_r01", "name": "Roof Terrace Slab", "element_type": "floor", "floor_level": "Roof Terrace",
                "start_x": 0.0, "start_y": 6.3, "start_z": 0.0, "end_x": 0.0, "end_y": 6.45, "end_z": 0.0,
                "length": 12.5, "width": 10.5, "height": 0.15, "thickness": 0.15, "area": 120.0, "volume": 18.0,
                "material": "Waterproofed Concrete Roof", "color": "#64748b"
            },

            # DOORS
            {
                "element_id": "door_d01", "name": "Grand Teak Entrance Door", "element_type": "door", "floor_level": "Ground Floor",
                "start_x": 0.0, "start_y": 0.0, "start_z": 5.0, "end_x": 0.0, "end_y": 2.2, "end_z": 5.0,
                "length": 1.2, "width": 0.12, "height": 2.2, "thickness": 0.12, "area": 2.64, "volume": 0.31,
                "material": "Solid Teak Wood", "color": "#d97706"
            },
            {
                "element_id": "door_d02", "name": "Kitchen Rear Door", "element_type": "door", "floor_level": "Ground Floor",
                "start_x": -5.0, "start_y": 0.0, "start_z": -5.0, "end_x": -5.0, "end_y": 2.1, "end_z": -5.0,
                "length": 1.0, "width": 0.1, "height": 2.1, "thickness": 0.1, "area": 2.1, "volume": 0.21,
                "material": "Flush Door Wood", "color": "#b45309"
            },
            {
                "element_id": "door_d03", "name": "Master Bedroom Door (1F)", "element_type": "door", "floor_level": "First Floor",
                "start_x": 2.0, "start_y": 3.3, "start_z": 0.0, "end_x": 2.0, "end_y": 5.4, "end_z": 0.0,
                "length": 1.0, "width": 0.1, "height": 2.1, "thickness": 0.1, "area": 2.1, "volume": 0.21,
                "material": "Laminated Timber Door", "color": "#b45309"
            },

            # WINDOWS
            {
                "element_id": "win_w01", "name": "Living Room Panoramic Glass Window", "element_type": "window", "floor_level": "Ground Floor",
                "start_x": 3.0, "start_y": 0.8, "start_z": 5.0, "end_x": 3.0, "end_y": 2.4, "end_z": 5.0,
                "length": 2.4, "width": 0.08, "height": 1.6, "thickness": 0.08, "area": 3.84, "volume": 0.3,
                "material": "Toughened Double Glass", "color": "#38bdf8"
            },
            {
                "element_id": "win_w02", "name": "Dining Area Bay Window", "element_type": "window", "floor_level": "Ground Floor",
                "start_x": -3.0, "start_y": 0.8, "start_z": 5.0, "end_x": -3.0, "end_y": 2.2, "end_z": 5.0,
                "length": 1.8, "width": 0.08, "height": 1.4, "thickness": 0.08, "area": 2.52, "volume": 0.2,
                "material": "UPVC Double Glazed", "color": "#38bdf8"
            },
            {
                "element_id": "win_w03", "name": "Master Suite Balcony Window (1F)", "element_type": "window", "floor_level": "First Floor",
                "start_x": 3.0, "start_y": 4.1, "start_z": 5.0, "end_x": 3.0, "end_y": 5.7, "end_z": 5.0,
                "length": 2.2, "width": 0.08, "height": 1.6, "thickness": 0.08, "area": 3.52, "volume": 0.28,
                "material": "Sliding Glass Window", "color": "#38bdf8"
            }
        ]

        for elem_dict in elements_data:
            elem = DesignElement(
                id=f"elem_{uuid.uuid4().hex[:8]}",
                project_id=project_id,
                **elem_dict
            )
            db.add(elem)

        # 4. Rooms
        rooms_data = [
            {"room_id": "rm_01", "name": "Grand Living & Dining Room", "floor_level": "Ground Floor", "area": 55.0, "length": 8.0, "width": 6.875, "height": 3.0, "room_type": "Living"},
            {"room_id": "rm_02", "name": "Modular Kitchen & Pantry", "floor_level": "Ground Floor", "area": 24.0, "length": 6.0, "width": 4.0, "height": 3.0, "room_type": "Kitchen"},
            {"room_id": "rm_03", "name": "Ground Guest Suite", "floor_level": "Ground Floor", "area": 30.0, "length": 6.0, "width": 5.0, "height": 3.0, "room_type": "Bedroom"},
            {"room_id": "rm_04", "name": "Master Suite with Balcony", "floor_level": "First Floor", "area": 42.0, "length": 7.0, "width": 6.0, "height": 3.0, "room_type": "Master Bedroom"},
            {"room_id": "rm_05", "name": "Bedroom 2 (Ensuite)", "floor_level": "First Floor", "area": 32.0, "length": 6.0, "width": 5.33, "height": 3.0, "room_type": "Bedroom"},
            {"room_id": "rm_06", "name": "Home Office / Lounge", "floor_level": "First Floor", "area": 22.0, "length": 5.5, "width": 4.0, "height": 3.0, "room_type": "Office"}
        ]

        for rm_dict in rooms_data:
            rm = Room(
                id=f"room_{uuid.uuid4().hex[:8]}",
                project_id=project_id,
                **rm_dict
            )
            db.add(rm)

        # 5. Quantity Takeoff Estimates
        quantities = [
            {"material_name": "Ready-Mix Concrete (M25 Grade)", "category": "Structural Concrete", "quantity": 78.5, "unit": "m³", "formula": "Volume of Columns (6.35m³) + Beams (4.15m³) + Slabs (68.0m³)"},
            {"material_name": "Fe500 TMT Steel Reinforcement", "category": "Structural Steel", "quantity": 6670.0, "unit": "kg", "formula": "78.5 m³ Concrete × 85 kg steel/m³"},
            {"material_name": "Fly-Ash Brick / AAC Blocks", "category": "Masonry", "quantity": 18500.0, "unit": "blocks", "formula": "Wall Net Surface Area (240 m²) × 77 blocks/m²"},
            {"material_name": "PPC Cement", "category": "Binding Agent", "quantity": 720.0, "unit": "bags", "formula": "Concrete (588 bags) + Masonry/Plaster (132 bags)"},
            {"material_name": "Crushed Sand / River Sand", "category": "Aggregates", "quantity": 88.0, "unit": "tons", "formula": "Concrete & Plaster mortar volume ratio"},
            {"material_name": "Premium Interior & Exterior Paint", "category": "Finishing", "quantity": 380.0, "unit": "liters", "formula": "Wall & Ceiling Paintable Area (580 m²)"},
            {"material_name": "Vitrified Tile Flooring", "category": "Finishing", "quantity": 210.0, "unit": "sq.m", "formula": "Total Net Usable Room Floor Area"},
            {"material_name": "Teak Wood & Timber Doors", "category": "Doors & Windows", "quantity": 8.0, "unit": "units", "formula": "Count of main, bedroom & utility doors"},
            {"material_name": "Toughened Double Glazed Windows", "category": "Doors & Windows", "quantity": 10.0, "unit": "units", "formula": "Count of exterior windows"}
        ]

        for q_dict in quantities:
            q_est = QuantityEstimate(
                id=f"q_{uuid.uuid4().hex[:8]}",
                project_id=project_id,
                **q_dict
            )
            db.add(q_est)

        # 6. Cost Estimation in INR (₹)
        cost_est = CostEstimate(
            id=f"cost_{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            material_cost=2765000.0, # ₹27.65 Lakhs
            labour_cost=1200000.0,   # ₹12.0 Lakhs
            equipment_cost=330000.0, # ₹3.3 Lakhs
            misc_cost=225800.0,      # ₹2.26 Lakhs
            total_cost=4520800.0,    # ₹45.2 Lakhs (₹1,750 / sq.ft × 2,583.3 sq.ft)
            cost_per_sqft=1750.0,
            location_factor=1.0,
            quality_factor=1.0,
            category_breakdown={
                "Civil & RCC Frame Work": 1808320.0,
                "Brickwork & Masonry": 813744.0,
                "Flooring & Tiling": 542496.0,
                "Electrical & Plumbing": 542496.0,
                "Doors & Windows": 452080.0,
                "Painting & Finishes": 361664.0
            }
        )
        db.add(cost_est)

        # 7. AI Analysis & Design Score
        ai_anal = AIAnalysis(
            id=f"ai_{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            overall_score=82,
            space_score=86,
            material_score=78,
            consistency_score=84,
            cost_score=80,
            summary="The drawing presents a robust, well-proportioned 2-storey residential building frame. Column grids align efficiently across levels. Minor space optimization opportunities detected in ground floor corridor and upper roof overhang.",
            observations=[
                {"topic": "Space Utilization", "status": "Good", "details": "Ground floor living-to-dining ratio is efficient at 1:1.2."},
                {"topic": "Structural Alignment", "status": "Passed", "details": "Vertical column continuity between GF and 1F is 100% aligned."},
                {"topic": "Material Distribution", "status": "Notice", "details": "Outer envelope masonry thickness (0.23m) provides excellent thermal mass."}
            ]
        )
        db.add(ai_anal)

        # 8. AI Recommendations Cards
        recs = [
            {
                "severity": "Medium",
                "category": "Space Optimization",
                "title": "Ground Floor Corridor Area Optimization",
                "recommendation": "Consider re-routing the ground floor entrance foyer slightly to absorb 4.2 sq.m of unused corridor space into the main Living Room.",
                "explanation": "The current foyer hallway creates an elongated circulation path that reduces effective usable living area."
            },
            {
                "severity": "Low",
                "category": "Material Optimization",
                "title": "Adopt AAC Light-Weight Blocks for Internal Partitions",
                "recommendation": "Replace traditional clay bricks with AAC (Autoclaved Aerated Concrete) blocks for non-load-bearing partition wall_g05.",
                "explanation": "Saves approximately 12% on dead weight load on first floor slabs and reduces plaster cement consumption by 15%."
            },
            {
                "severity": "High",
                "category": "Structural Observation",
                "title": "Verify Roof Terrace Parapet & Water Drainage Slope",
                "recommendation": "Ensure roof slab 'flr_r01' specifies a minimum 1:100 slope towards rainwater downpipes with elastomeric waterproofing membrane.",
                "explanation": "Flat roof slabs without explicit slope gradients risk water ponding and long-term reinforcement corrosion in monsoon regions."
            },
            {
                "severity": "Medium",
                "category": "Cost Optimization",
                "title": "UPVC Glazing Alternate for West Facing Windows",
                "recommendation": "Use UPVC double-glazed energy-efficient windows on west-facing facade 'win_w02' to lower HVAC cooling loads.",
                "explanation": "Reduces solar heat gain coefficient (SHGC) by 28%, lowering ongoing air-conditioning electricity expenditure."
            }
        ]

        for r_dict in recs:
            rec = Recommendation(
                id=f"rec_{uuid.uuid4().hex[:8]}",
                project_id=project_id,
                **r_dict
            )
            db.add(rec)

        db.commit()
        db.refresh(demo_project)
        return demo_project
