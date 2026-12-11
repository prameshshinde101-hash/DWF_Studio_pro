import { Project, ThreeDData, AIAnalysis, CostEstimate, QuantityEstimate, DashboardOverviewData } from '../types';

export const DEMO_PROJECT: Project = {
  id: "demo_project_01",
  name: "Modern 2-Storey Residential Villa",
  description: "Sample architectural drawing of a modern 2-storey villa with 4 bedrooms, open dining living area, roof terrace, and structural reinforced concrete frames.",
  building_type: "Residential Villa",
  location: "Pune",
  quality_level: "Standard",
  num_floors: 2,
  total_area: 240.0,
  status: "Completed",
  is_demo: 1,
  created_at: new Date().toISOString(),
  element_count: 24,
  estimated_cost: 4520800.0
};

export const DEMO_3D_DATA: ThreeDData = {
  project_id: "demo_project_01",
  project_name: "Modern 2-Storey Residential Villa",
  units: "meters",
  elements: [
    // Ground Floor Perimeter Walls
    { id: "e1", project_id: "demo_project_01", element_id: "wall_g01", name: "North Exterior Wall (GF)", element_type: "wall", floor_level: "Ground Floor", start_x: -6, start_y: 0, start_z: -5, end_x: 6, end_y: 3, end_z: -5, length: 12, width: 0.23, height: 3, thickness: 0.23, area: 36, volume: 8.28, material: "AAC Blocks / Brick Masonry", color: "#94a3b8" },
    { id: "e2", project_id: "demo_project_01", element_id: "wall_g02", name: "South Exterior Wall (GF)", element_type: "wall", floor_level: "Ground Floor", start_x: -6, start_y: 0, start_z: 5, end_x: 6, end_y: 3, end_z: 5, length: 12, width: 0.23, height: 3, thickness: 0.23, area: 36, volume: 8.28, material: "AAC Blocks / Brick Masonry", color: "#94a3b8" },
    { id: "e3", project_id: "demo_project_01", element_id: "wall_g03", name: "West Exterior Wall (GF)", element_type: "wall", floor_level: "Ground Floor", start_x: -6, start_y: 0, start_z: -5, end_x: -6, end_y: 3, end_z: 5, length: 10, width: 0.23, height: 3, thickness: 0.23, area: 30, volume: 6.9, material: "AAC Blocks / Brick Masonry", color: "#94a3b8" },
    { id: "e4", project_id: "demo_project_01", element_id: "wall_g04", name: "East Exterior Wall (GF)", element_type: "wall", floor_level: "Ground Floor", start_x: 6, start_y: 0, start_z: -5, end_x: 6, end_y: 3, end_z: 5, length: 10, width: 0.23, height: 3, thickness: 0.23, area: 30, volume: 6.9, material: "AAC Blocks / Brick Masonry", color: "#94a3b8" },
    { id: "e5", project_id: "demo_project_01", element_id: "wall_g05", name: "Living Room Partition Wall (GF)", element_type: "wall", floor_level: "Ground Floor", start_x: 0, start_y: 0, start_z: -5, end_x: 0, end_y: 3, end_z: 1, length: 6, width: 0.15, height: 3, thickness: 0.15, area: 18, volume: 2.7, material: "Brick Partition", color: "#cbd5e1" },

    // First Floor Perimeter Walls
    { id: "e6", project_id: "demo_project_01", element_id: "wall_f01", name: "North Exterior Wall (1F)", element_type: "wall", floor_level: "First Floor", start_x: -6, start_y: 3.3, start_z: -5, end_x: 6, end_y: 6.3, end_z: -5, length: 12, width: 0.23, height: 3, thickness: 0.23, area: 36, volume: 8.28, material: "AAC Blocks / Brick Masonry", color: "#64748b" },
    { id: "e7", project_id: "demo_project_01", element_id: "wall_f02", name: "South Exterior Wall (1F)", element_type: "wall", floor_level: "First Floor", start_x: -6, start_y: 3.3, start_z: 5, end_x: 6, end_y: 6.3, end_z: 5, length: 12, width: 0.23, height: 3, thickness: 0.23, area: 36, volume: 8.28, material: "AAC Blocks / Brick Masonry", color: "#64748b" },
    { id: "e8", project_id: "demo_project_01", element_id: "wall_f03", name: "West Exterior Wall (1F)", element_type: "wall", floor_level: "First Floor", start_x: -6, start_y: 3.3, start_z: -5, end_x: -6, end_y: 6.3, end_z: 5, length: 10, width: 0.23, height: 3, thickness: 0.23, area: 30, volume: 6.9, material: "AAC Blocks / Brick Masonry", color: "#64748b" },
    { id: "e9", project_id: "demo_project_01", element_id: "wall_f04", name: "East Exterior Wall (1F)", element_type: "wall", floor_level: "First Floor", start_x: 6, start_y: 3.3, start_z: -5, end_x: 6, end_y: 6.3, end_z: 5, length: 10, width: 0.23, height: 3, thickness: 0.23, area: 30, volume: 6.9, material: "AAC Blocks / Brick Masonry", color: "#64748b" },

    // Structural Columns
    { id: "e10", project_id: "demo_project_01", element_id: "col_01", name: "Column C1 (NW Corner)", element_type: "column", floor_level: "Ground Floor", start_x: -6, start_y: 0, start_z: -5, end_x: -6, end_y: 6.3, end_z: -5, length: 0.45, width: 0.45, height: 6.3, thickness: 0.45, area: 11.34, volume: 1.27, material: "Reinforced Concrete M25", color: "#334155" },
    { id: "e11", project_id: "demo_project_01", element_id: "col_02", name: "Column C2 (NE Corner)", element_type: "column", floor_level: "Ground Floor", start_x: 6, start_y: 0, start_z: -5, end_x: 6, end_y: 6.3, end_z: -5, length: 0.45, width: 0.45, height: 6.3, thickness: 0.45, area: 11.34, volume: 1.27, material: "Reinforced Concrete M25", color: "#334155" },
    { id: "e12", project_id: "demo_project_01", element_id: "col_03", name: "Column C3 (SW Corner)", element_type: "column", floor_level: "Ground Floor", start_x: -6, start_y: 0, start_z: 5, end_x: -6, end_y: 6.3, end_z: 5, length: 0.45, width: 0.45, height: 6.3, thickness: 0.45, area: 11.34, volume: 1.27, material: "Reinforced Concrete M25", color: "#334155" },
    { id: "e13", project_id: "demo_project_01", element_id: "col_04", name: "Column C4 (SE Corner)", element_type: "column", floor_level: "Ground Floor", start_x: 6, start_y: 0, start_z: 5, end_x: 6, end_y: 6.3, end_z: 5, length: 0.45, width: 0.45, height: 6.3, thickness: 0.45, area: 11.34, volume: 1.27, material: "Reinforced Concrete M25", color: "#334155" },
    { id: "e14", project_id: "demo_project_01", element_id: "col_05", name: "Column C5 (Center Spine)", element_type: "column", floor_level: "Ground Floor", start_x: 0, start_y: 0, start_z: 0, end_x: 0, end_y: 6.3, end_z: 0, length: 0.45, width: 0.45, height: 6.3, thickness: 0.45, area: 11.34, volume: 1.27, material: "Reinforced Concrete M25", color: "#334155" },

    // Beams
    { id: "e15", project_id: "demo_project_01", element_id: "beam_b01", name: "Plinth Tie Beam B1", element_type: "beam", floor_level: "Ground Floor", start_x: -6, start_y: 3, start_z: -5, end_x: 6, end_y: 3.3, end_z: -5, length: 12, width: 0.3, height: 0.3, thickness: 0.3, area: 7.2, volume: 1.08, material: "Structural Steel & RCC Beam", color: "#1e293b" },
    { id: "e16", project_id: "demo_project_01", element_id: "beam_b02", name: "Roof Perimeter Beam B2", element_type: "beam", floor_level: "First Floor", start_x: -6, start_y: 6, start_z: -5, end_x: 6, end_y: 6.3, end_z: -5, length: 12, width: 0.3, height: 0.3, thickness: 0.3, area: 7.2, volume: 1.08, material: "Structural Steel & RCC Beam", color: "#1e293b" },

    // Floors
    { id: "e17", project_id: "demo_project_01", element_id: "flr_g01", name: "Ground Floor Plinth Slab", element_type: "floor", floor_level: "Ground Floor", start_x: 0, start_y: -0.15, start_z: 0, end_x: 0, end_y: 0, end_z: 0, length: 12.5, width: 10.5, height: 0.15, thickness: 0.15, area: 120, volume: 18, material: "Concrete PCC Base + Tiles", color: "#cbd5e1" },
    { id: "e18", project_id: "demo_project_01", element_id: "flr_f01", name: "First Floor RCC Slab", element_type: "floor", floor_level: "First Floor", start_x: 0, start_y: 3, start_z: 0, end_x: 0, end_y: 3.15, end_z: 0, length: 12.5, width: 10.5, height: 0.15, thickness: 0.15, area: 120, volume: 18, material: "Reinforced Concrete M25 Slab", color: "#94a3b8" },
    { id: "e19", project_id: "demo_project_01", element_id: "flr_r01", name: "Roof Terrace Slab", element_type: "floor", floor_level: "Roof Terrace", start_x: 0, start_y: 6.3, start_z: 0, end_x: 0, end_y: 6.45, end_z: 0, length: 12.5, width: 10.5, height: 0.15, thickness: 0.15, area: 120, volume: 18, material: "Waterproofed Concrete Roof", color: "#64748b" },

    // Doors & Windows
    { id: "e20", project_id: "demo_project_01", element_id: "door_d01", name: "Grand Teak Entrance Door", element_type: "door", floor_level: "Ground Floor", start_x: 0, start_y: 0, start_z: 5, end_x: 0, end_y: 2.2, end_z: 5, length: 1.2, width: 0.12, height: 2.2, thickness: 0.12, area: 2.64, volume: 0.31, material: "Solid Teak Wood", color: "#d97706" },
    { id: "e21", project_id: "demo_project_01", element_id: "door_d02", name: "Kitchen Rear Door", element_type: "door", floor_level: "Ground Floor", start_x: -5, start_y: 0, start_z: -5, end_x: -5, end_y: 2.1, end_z: -5, length: 1, width: 0.1, height: 2.1, thickness: 0.1, area: 2.1, volume: 0.21, material: "Flush Door Wood", color: "#b45309" },
    { id: "e22", project_id: "demo_project_01", element_id: "win_w01", name: "Living Room Panoramic Glass Window", element_type: "window", floor_level: "Ground Floor", start_x: 3, start_y: 0.8, start_z: 5, end_x: 3, end_y: 2.4, end_z: 5, length: 2.4, width: 0.08, height: 1.6, thickness: 0.08, area: 3.84, volume: 0.3, material: "Toughened Double Glass", color: "#38bdf8" },
    { id: "e23", project_id: "demo_project_01", element_id: "win_w02", name: "Dining Area Bay Window", element_type: "window", floor_level: "Ground Floor", start_x: -3, start_y: 0.8, start_z: 5, end_x: -3, end_y: 2.2, end_z: 5, length: 1.8, width: 0.08, height: 1.4, thickness: 0.08, area: 2.52, volume: 0.2, material: "UPVC Double Glazed", color: "#38bdf8" },
    { id: "e24", project_id: "demo_project_01", element_id: "win_w03", name: "Master Suite Balcony Window (1F)", element_type: "window", floor_level: "First Floor", start_x: 3, start_y: 4.1, start_z: 5, end_x: 3, end_y: 5.7, end_z: 5, length: 2.2, width: 0.08, height: 1.6, thickness: 0.08, area: 3.52, volume: 0.28, material: "Sliding Glass Window", color: "#38bdf8" }
  ],
  rooms: [
    { id: "r1", project_id: "demo_project_01", room_id: "rm_01", name: "Grand Living & Dining Room", floor_level: "Ground Floor", area: 55.0, length: 8.0, width: 6.875, height: 3.0, room_type: "Living" },
    { id: "r2", project_id: "demo_project_01", room_id: "rm_02", name: "Modular Kitchen & Pantry", floor_level: "Ground Floor", area: 24.0, length: 6.0, width: 4.0, height: 3.0, room_type: "Kitchen" },
    { id: "r3", project_id: "demo_project_01", room_id: "rm_03", name: "Ground Guest Suite", floor_level: "Ground Floor", area: 30.0, length: 6.0, width: 5.0, height: 3.0, room_type: "Bedroom" },
    { id: "r4", project_id: "demo_project_01", room_id: "rm_04", name: "Master Suite with Balcony", floor_level: "First Floor", area: 42.0, length: 7.0, width: 6.0, height: 3.0, room_type: "Master Bedroom" },
    { id: "r5", project_id: "demo_project_01", room_id: "rm_05", name: "Bedroom 2 (Ensuite)", floor_level: "First Floor", area: 32.0, length: 6.0, width: 5.33, height: 3.0, room_type: "Bedroom" },
    { id: "r6", project_id: "demo_project_01", room_id: "rm_06", name: "Home Office / Lounge", floor_level: "First Floor", area: 22.0, length: 5.5, width: 4.0, height: 3.0, room_type: "Office" }
  ]
};

export const DEMO_AI_ANALYSIS: AIAnalysis = {
  id: "ai_demo",
  project_id: "demo_project_01",
  overall_score: 82,
  space_score: 86,
  material_score: 78,
  consistency_score: 84,
  cost_score: 80,
  summary: "The drawing presents a robust, well-proportioned 2-storey residential building frame. Column grids align efficiently across levels. Minor space optimization opportunities detected in ground floor corridor and upper roof overhang.",
  observations: [
    { topic: "Space Utilization", status: "Good", details: "Ground floor living-to-dining ratio is efficient at 1:1.2." },
    { topic: "Structural Alignment", status: "Passed", details: "Vertical column continuity between GF and 1F is 100% aligned." },
    { topic: "Material Distribution", status: "Notice", details: "Outer envelope masonry thickness (0.23m) provides excellent thermal mass." }
  ],
  recommendations: [
    {
      id: "rec_1",
      project_id: "demo_project_01",
      severity: "Medium",
      category: "Space Optimization",
      title: "Ground Floor Corridor Area Optimization",
      recommendation: "Consider re-routing the ground floor entrance foyer slightly to absorb 4.2 sq.m of unused corridor space into the main Living Room.",
      explanation: "The current foyer hallway creates an elongated circulation path that reduces effective usable living area."
    },
    {
      id: "rec_2",
      project_id: "demo_project_01",
      severity: "Low",
      category: "Material Optimization",
      title: "Adopt AAC Light-Weight Blocks for Internal Partitions",
      recommendation: "Replace traditional clay bricks with AAC (Autoclaved Aerated Concrete) blocks for non-load-bearing partition wall_g05.",
      explanation: "Saves approximately 12% on dead weight load on first floor slabs and reduces plaster cement consumption by 15%."
    },
    {
      id: "rec_3",
      project_id: "demo_project_01",
      severity: "High",
      category: "Structural Observation",
      title: "Verify Roof Terrace Parapet & Water Drainage Slope",
      recommendation: "Ensure roof slab 'flr_r01' specifies a minimum 1:100 slope towards rainwater downpipes with elastomeric waterproofing membrane.",
      explanation: "Flat roof slabs without explicit slope gradients risk water ponding and long-term reinforcement corrosion in monsoon regions."
    },
    {
      id: "rec_4",
      project_id: "demo_project_01",
      severity: "Medium",
      category: "Cost Optimization",
      title: "UPVC Glazing Alternate for West Facing Windows",
      recommendation: "Use UPVC double-glazed energy-efficient windows on west-facing facade 'win_w02' to lower HVAC cooling loads.",
      explanation: "Reduces solar heat gain coefficient (SHGC) by 28%, lowering ongoing air-conditioning electricity expenditure."
    }
  ]
};

export const DEMO_COST_ESTIMATE: CostEstimate = {
  id: "cost_demo",
  project_id: "demo_project_01",
  material_cost: 2765000.0,
  labour_cost: 1200000.0,
  equipment_cost: 330000.0,
  misc_cost: 225800.0,
  total_cost: 4520800.0,
  cost_per_sqft: 1750.0,
  location_factor: 1.0,
  quality_factor: 1.0,
  category_breakdown: {
    "Civil & RCC Frame Work": 1808320.0,
    "Brickwork & Masonry": 813744.0,
    "Flooring & Tiling": 542496.0,
    "Electrical & Plumbing": 542496.0,
    "Doors & Windows": 452080.0,
    "Painting & Finishes": 361664.0
  }
};

export const DEMO_QUANTITIES: QuantityEstimate[] = [
  { id: "q1", project_id: "demo_project_01", material_name: "Ready-Mix Concrete (M25 Grade)", category: "Structural Concrete", quantity: 78.5, unit: "m³", formula: "Volume of Columns + Beams + Slabs" },
  { id: "q2", project_id: "demo_project_01", material_name: "Fe500 TMT Steel Reinforcement", category: "Structural Steel", quantity: 6670.0, unit: "kg", formula: "78.5 m³ Concrete × 85 kg steel/m³" },
  { id: "q3", project_id: "demo_project_01", material_name: "Fly-Ash Brick / AAC Blocks", category: "Masonry", quantity: 18500.0, unit: "blocks", formula: "Wall Net Surface Area × 77 blocks/m²" },
  { id: "q4", project_id: "demo_project_01", material_name: "PPC Cement", category: "Binding Agent", quantity: 720.0, unit: "bag", formula: "Concrete (588 bags) + Masonry (132 bags)" },
  { id: "q5", project_id: "demo_project_01", material_name: "Crushed Sand / River Sand", category: "Aggregates", quantity: 88.0, unit: "ton", formula: "Concrete & Plaster mortar volume ratio" },
  { id: "q6", project_id: "demo_project_01", material_name: "Premium Interior & Exterior Paint", category: "Finishing", quantity: 380.0, unit: "liter", formula: "Wall & Ceiling Paintable Area (580 m²)" },
  { id: "q7", project_id: "demo_project_01", material_name: "Vitrified Tile Flooring", category: "Finishing", quantity: 210.0, unit: "sq.m", formula: "Total Net Usable Room Floor Area" },
  { id: "q8", project_id: "demo_project_01", material_name: "Teak Wood & Timber Doors", category: "Doors & Windows", quantity: 8.0, unit: "unit", formula: "Count of main, bedroom & utility doors" },
  { id: "q9", project_id: "demo_project_01", material_name: "Toughened Double Glazed Windows", category: "Doors & Windows", quantity: 10.0, unit: "unit", formula: "Count of exterior windows" }
];

export const DEMO_OVERVIEW: DashboardOverviewData = {
  total_projects: 4,
  files_processed: 6,
  total_construction_value: 16850000.0,
  design_issues_count: 14,
  recent_projects: [
    DEMO_PROJECT,
    {
      id: "proj_002",
      name: "Commercial Office Complex Frame",
      description: "Structural layout for a 4-storey IT office building in Hinjewadi.",
      building_type: "Commercial",
      location: "Pune",
      quality_level: "Premium",
      num_floors: 4,
      total_area: 580.0,
      status: "Completed",
      is_demo: 0,
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      element_count: 48,
      estimated_cost: 11200000.0
    },
    {
      id: "proj_003",
      name: "Luxury Duplex Penthouse Plan",
      description: "Architectural DWF plan with customized interior spans.",
      building_type: "Residential",
      location: "Mumbai",
      quality_level: "Luxury",
      num_floors: 2,
      total_area: 320.0,
      status: "Completed",
      is_demo: 0,
      created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      element_count: 32,
      estimated_cost: 8900000.0
    }
  ]
};
