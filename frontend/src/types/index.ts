export interface Project {
  id: string;
  name: string;
  description?: string;
  building_type: string;
  location: string;
  quality_level: string;
  num_floors: number;
  total_area: number; // sq meters
  status: string;
  is_demo: number;
  created_at: string;
  element_count?: number;
  estimated_cost?: number;
}

export interface DesignElement {
  id: string;
  project_id: string;
  element_id: string;
  name: string;
  element_type: 'wall' | 'column' | 'beam' | 'floor' | 'door' | 'window';
  floor_level: string;
  start_x: number;
  start_y: number;
  start_z: number;
  end_x: number;
  end_y: number;
  end_z: number;
  length: number;
  width: number;
  height: number;
  thickness: number;
  area: number;
  volume: number;
  material: string;
  color: string;
  extra_properties?: Record<string, any>;
}

export interface Room {
  id: string;
  project_id: string;
  room_id: string;
  name: string;
  floor_level: string;
  area: number;
  length: number;
  width: number;
  height: number;
  room_type: string;
}

export interface ThreeDData {
  project_id: string;
  project_name: string;
  units: string;
  elements: DesignElement[];
  rooms: Room[];
}

export interface QuantityEstimate {
  id: string;
  project_id: string;
  material_name: string;
  category: string;
  quantity: number;
  unit: string;
  formula?: string;
}

export interface CostEstimate {
  id: string;
  project_id: string;
  material_cost: number;
  labour_cost: number;
  equipment_cost: number;
  misc_cost: number;
  total_cost: number;
  cost_per_sqft: number;
  location_factor: number;
  quality_factor: number;
  category_breakdown?: Record<string, number>;
}

export interface Recommendation {
  id: string;
  project_id: string;
  severity: 'High' | 'Medium' | 'Low';
  category: 'Space Optimization' | 'Material Optimization' | 'Structural Observation' | 'Cost Optimization' | 'Design Consistency';
  title: string;
  recommendation: string;
  explanation?: string;
}

export interface AIAnalysis {
  id: string;
  project_id: string;
  overall_score: number;
  space_score: number;
  material_score: number;
  consistency_score: number;
  cost_score: number;
  summary?: string;
  observations?: Array<{ topic: string; status: string; details: string }>;
  recommendations: Recommendation[];
}

export interface DashboardOverviewData {
  total_projects: number;
  files_processed: number;
  total_construction_value: number;
  design_issues_count: number;
  recent_projects: Project[];
}

export interface MaterialPrice {
  id: string;
  project_id?: string;
  material_name: string;
  unit: string;
  base_rate: number;
  category: string;
}

export interface TimelinePhase {
  id: number;
  name: string;
  days: number;
  start_day: number;
  end_day: number;
  critical: boolean;
  color: string;
  tasks: string[];
  crew: string;
  inspection_gate: string;
}

export interface TimelineEstimate {
  project_id: string;
  total_days: number;
  total_months: number;
  critical_path_days: number;
  peak_crew_size: number;
  total_man_days: number;
  schedule_mode: 'standard' | 'fast' | 'monsoon';
  phases: TimelinePhase[];
}
