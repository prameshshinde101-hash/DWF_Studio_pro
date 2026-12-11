from typing import Dict, Any, List
import math
from sqlalchemy.orm import Session
from app.models.element import DesignElement
from app.models.project import Project

class ConstructionTimelineEngine:
    """
    Parametric Construction Schedule & Timeline Estimator.
    Calculates duration in days, labor man-days, critical paths, and phase schedules
    governed by CPWD labor output standards, IS:456 concrete curing cycles, and building scale.
    """

    BASE_PHASES_TEMPLATE = [
        {
            "id": 1,
            "name": "Site Mobilization & Earthwork Excavation",
            "base_weight": 0.08, # ~8% of duration
            "min_days": 12,
            "critical": False,
            "color": "#0284c7",
            "tasks": [
                "Soil bearing test & boundary survey clearance",
                "Centerline layout grid marking & footing pits excavation",
                "Anti-termite chemical soil barrier treatment",
                "PCC (Plain Cement Concrete 1:4:8) leveling bed casting"
            ],
            "crew": "1 Surveyor, 2 Equipment Operators, 6 Helpers",
            "inspection_gate": "PCC bed level verification & soil compaction sign-off"
        },
        {
            "id": 2,
            "name": "Substructure & Plinth Level Beam",
            "base_weight": 0.13,
            "min_days": 21,
            "critical": True,
            "color": "#0369a1",
            "tasks": [
                "Isolated stepped column footings reinforcement tying",
                "Plinth level tie-beam shuttering, casting & 14d water curing",
                "Bituminous damp-proof coating on plinth masonry",
                "Internal earth backfilling with mechanical roller ramming"
            ],
            "crew": "4 Masons, 3 Barbenders, 3 Carpenters, 6 Helpers",
            "inspection_gate": "7-day concrete cube compressive strength test (min 17 MPa)"
        },
        {
            "id": 3,
            "name": "Ground Floor RCC Frame & Slab Curing",
            "base_weight": 0.16,
            "min_days": 28,
            "critical": True,
            "color": "#4f46e5",
            "tasks": [
                "Ground floor column reinforcement cage erection & casting",
                "Beam centering formwork and 125mm slab steel layout",
                "Concealed electrical conduit pipes & fan hook boxes",
                "M25 grade ready-mix concrete pouring & 21-day pond curing (IS:456)"
            ],
            "crew": "4 Masons, 4 Barbenders, 4 Carpenters, 8 Helpers",
            "inspection_gate": "28-day cube test (min 25 MPa) prior to prop removal"
        },
        {
            "id": 4,
            "name": "First Floor RCC Frame & Roof Terrace Slab",
            "base_weight": 0.15,
            "min_days": 25,
            "critical": True,
            "color": "#7c3aed",
            "tasks": [
                "First floor column casting & vertical plumb check",
                "Terrace slab formwork with integrated 1:100 rainwater drainage slope",
                "Roof beam & slab casting with integral waterproofing compound",
                "Continuous ponding water curing for 21 days"
            ],
            "crew": "4 Masons, 4 Barbenders, 4 Carpenters, 8 Helpers",
            "inspection_gate": "Terrace slope verification & de-shuttering inspection"
        },
        {
            "id": 5,
            "name": "External & Internal Partition Masonry",
            "base_weight": 0.12,
            "min_days": 18,
            "critical": False,
            "color": "#059669",
            "tasks": [
                "230mm external AAC block weather envelope construction",
                "115mm internal room partition walls & lintel bands",
                "Precast RCC door/window lintels & sunshades (chajjas)",
                "Holdfast steel bracket anchoring for door frames"
            ],
            "crew": "6 Masons, 6 Helpers",
            "inspection_gate": "Plumb-line verticality & room diagonal squareness check"
        },
        {
            "id": 6,
            "name": "MEP Concealed Rough-Ins (Plumbing & Electrical)",
            "base_weight": 0.09,
            "min_days": 14,
            "critical": False,
            "color": "#d97706",
            "tasks": [
                "Wall chasing & heavy-duty PVC electrical conduits",
                "CPVC hot/cold water supply pipe concealment & testing",
                "Soil and waste vertical drainage pipe stacks",
                "Distribution board (DB) and switchbox installation"
            ],
            "crew": "2 Electricians, 2 Plumbers, 4 Helpers",
            "inspection_gate": "10 kg/cm² hydrostatic pressure leak test for 24 hours"
        },
        {
            "id": 7,
            "name": "Internal/External Plaster & Terrace Waterproofing",
            "base_weight": 0.11,
            "min_days": 18,
            "critical": True,
            "color": "#ea580c",
            "tasks": [
                "12mm smooth cement plaster on internal brick walls",
                "20mm two-coat sand-faced waterproof external plaster",
                "Terrace polymer-modified elastomeric waterproofing membrane",
                "Water ponding test on terrace for 72 hours without dampness"
            ],
            "crew": "6 Masons, 8 Helpers",
            "inspection_gate": "72-hr zero-leakage ponding certificate on terrace"
        },
        {
            "id": 8,
            "name": "Flooring, Wall Dado, Doors & Glazing",
            "base_weight": 0.10,
            "min_days": 16,
            "critical": False,
            "color": "#0d9488",
            "tasks": [
                "600×600 double-charged vitrified tile flooring over mortar bed",
                "7-foot glazed ceramic tile dado in all bathrooms & kitchen",
                "Granite kitchen platform with stainless steel sink installation",
                "Teak wood main entrance door & UPVC sliding windows"
            ],
            "crew": "4 Tiling Masons, 2 Carpenters, 2 Glaziers, 4 Helpers",
            "inspection_gate": "Tile hollow-sound acoustic inspection & window water-tightness"
        },
        {
            "id": 9,
            "name": "Painting, Fixtures, Snagging & Handover",
            "base_weight": 0.10,
            "min_days": 14,
            "critical": False,
            "color": "#16a34a",
            "tasks": [
                "Acrylic wall putty (2 coats) & primer application",
                "2 coats premium interior emulsion & exterior weathercoat",
                "Modular electrical switches, LED lights, CP fittings & sanitaryware",
                "Deep chemical cleaning, final snag rectifications & keys handover"
            ],
            "crew": "6 Painters, 2 Electricians, 2 Plumbers, 2 Cleaners",
            "inspection_gate": "Architect final handover punchlist clearance"
        }
    ]

    MODE_FACTORS = {
        "standard": {
            "multiplier": 1.0,
            "crew_range": "16–18",
            "title": "Standard Single Shift (8h/day)",
            "desc": "Optimal balance of quality, safety & budget. Includes standard IS:456 concrete curing periods."
        },
        "fast": {
            "multiplier": 0.715,
            "crew_range": "26–30",
            "title": "Fast-Track Double Shift (16h/day)",
            "desc": "Accelerated execution using M25 RMC with plasticizers, pre-cured AAC blocks & overlapping MEP crews."
        },
        "monsoon": {
            "multiplier": 1.17,
            "crew_range": "14–16",
            "title": "Monsoon Buffered (+40 Days Contingency)",
            "desc": "Includes planned weather contingencies for heavy rainfall periods, protecting exterior plastering & roof curing."
        }
    }

    @classmethod
    def calculate_timeline(
        cls,
        db: Session,
        project_id: str,
        mode: str = "standard"
    ) -> Dict[str, Any]:
        project = db.query(Project).filter(Project.id == project_id).first()
        total_area = project.total_area if project and project.total_area else 312.0
        num_floors = project.num_floors if project and project.num_floors else 2

        # Benchmark standard: 312 m2 (2 floors) -> 235 working days standard
        # Scaling formula: Total days scales with area^0.4 and floors
        area_scale = math.pow(total_area / 312.0, 0.45)
        floor_scale = 1.0 + (max(0, num_floors - 2) * 0.28)
        base_calculated_days = round(235 * area_scale * floor_scale)
        # Clamp to realistic residential bounds
        base_days = max(120, min(750, base_calculated_days))

        mode_info = cls.MODE_FACTORS.get(mode, cls.MODE_FACTORS["standard"])
        mode_mult = mode_info["multiplier"]

        total_days = round(base_days * mode_mult)
        total_months = round(total_days / 30.4, 1)

        # Calculate phases
        phases = []
        running_day = 1
        critical_days_total = 0

        for i, tmpl in enumerate(cls.BASE_PHASES_TEMPLATE):
            raw_days = round(total_days * tmpl["base_weight"])
            phase_days = max(tmpl["min_days"] if mode != "fast" else max(10, round(tmpl["min_days"] * 0.75)), raw_days)
            
            # If last phase, balance to match total_days
            if i == len(cls.BASE_PHASES_TEMPLATE) - 1:
                used = sum(p["days"] for p in phases)
                phase_days = max(12, total_days - used)
                total_days = used + phase_days

            start_day = running_day
            end_day = running_day + phase_days - 1
            running_day = end_day + 1

            if tmpl["critical"]:
                critical_days_total += phase_days

            phases.append({
                "id": tmpl["id"],
                "name": tmpl["name"],
                "days": phase_days,
                "start_day": start_day,
                "end_day": end_day,
                "critical": tmpl["critical"],
                "color": tmpl["color"],
                "tasks": tmpl["tasks"],
                "crew": tmpl["crew"],
                "inspection_gate": tmpl["inspection_gate"]
            })

        # Calculate total man-days
        avg_crew = 17 if mode == "standard" else 28 if mode == "fast" else 15
        total_man_days = round(total_days * avg_crew * 0.86)

        return {
            "project_id": project_id,
            "mode": mode,
            "mode_title": mode_info["title"],
            "mode_description": mode_info["desc"],
            "total_days": total_days,
            "calendar_months": total_months,
            "critical_path_days": critical_days_total,
            "daily_workforce": mode_info["crew_range"],
            "total_man_days": f"{total_man_days:,}",
            "built_up_area_sqm": total_area,
            "built_up_area_sqft": round(total_area * 10.7639, 1),
            "floors": num_floors,
            "phases": phases
        }
