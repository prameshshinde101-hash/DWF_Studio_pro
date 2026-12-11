# Product Requirements Document (PRD)

## AI-Based DWF Reader with 3D Visualization & Construction Cost Estimation

> **Product Tagline:** "Turn Engineering Drawings into Intelligent 3D Insights."

**Version:** 1.0.0  
**Last Updated:** 2026-10-10  
**Status:** Active Development  

---

## 1. Product Vision

Deliver an end-to-end web platform that empowers civil engineers, architects, and construction project managers to upload Autodesk DWF engineering drawings, automatically extract parametric 3D structural models, receive AI-driven design audits, and generate accurate construction cost estimations in Indian Rupees (₹) — all from a single browser tab.

---

## 2. Target Users

| Persona | Need |
|---|---|
| **Civil Engineer** | Rapid quantity takeoff, BOQ generation, and structural integrity checks from DWF files. |
| **Architect** | Interactive 3D visualization of submitted designs with camera presets and element filtering. |
| **Project Manager** | Quick cost estimates (INR ₹), location/quality multipliers, and construction timeline schedules for budgeting and planning. |
| **Construction Estimator** | Material-wise cost breakdowns, labour/equipment percentages, and printable PDF reports for tender documents. |
| **Students / Demo Users** | One-click demo project to explore the full platform without uploading real DWF files. |

---

## 3. Core Feature Modules

### 3.1 — DWF File Upload & Parsing Pipeline

| Attribute | Detail |
|---|---|
| **Input** | `.dwf` files (Autodesk Design Web Format) |
| **Processing** | PKZIP stream decompression → XML manifest extraction → 2D/3D entity parsing |
| **Extracted Entities** | Walls, Columns, Beams, Floors, Doors, Windows, Rooms |
| **Fallback Behavior** | If binary W2D/W3D streams cannot be parsed, generate intelligent heuristic fallback data from project metadata and notify the user with clear diagnostics (no crash). |
| **Validation** | Extension check, file-exists check, ZIP integrity check |

### 3.2 — Interactive 3D CAD Viewer

| Attribute | Detail |
|---|---|
| **Engine** | Three.js via React Three Fiber (`@react-three/fiber` + `@react-three/drei`) |
| **Controls** | Orbit controls — Rotate, Zoom, Pan |
| **Camera Presets** | 3D Isometric, Top Plan, Front Elevation, Side Elevation |
| **Selection** | Click-to-select with emissive glow highlight and real-time property inspector panel |
| **Filtering** | Category toggles (Walls, Columns, Beams, Floors, Doors, Windows), Floor Level filter |
| **Rendering** | Parametric box/mesh geometry generated from element dimensions; color-coded by element type |

### 3.3 — AI Design Analysis Engine

| Attribute | Detail |
|---|---|
| **Scoring Model** | 4 Sub-Scores (Space, Material, Consistency, Cost) → Overall Health Rating (0–100) |
| **Observations** | Categorized cards with severity levels (High / Medium / Low) |
| **Optimization Categories** | Space Optimization, Material Optimization, Structural Observation, Cost Optimization, Design Consistency |
| **AI Backend** | OpenAI API (gpt-4o-mini by default) when `OPENAI_API_KEY` is configured |
| **Fallback** | Comprehensive local rule-based engine that runs deterministic heuristics from element counts, dimensions, and ratios |
| **Disclaimer** | All AI outputs carry an engineering disclaimer — not a substitute for certified review |

### 3.4 — Context-Aware AI Assistant Chat

| Attribute | Detail |
|---|---|
| **Interface** | Slide-out chat drawer embedded in the project detail page |
| **Context Grounding** | Answers are grounded strictly on processed project data (element counts, areas, costs, materials) |
| **AI Backend** | OpenAI API with system prompt containing project data context |
| **Fallback** | Pattern-matched local responses for common questions (element counts, total area, cost breakdowns) |

### 3.5 — Quantity Takeoff & Cost Estimation Engine

| Attribute | Detail |
|---|---|
| **Quantities Calculated** | Ready-Mix Concrete (m³), TMT Steel (kg), Masonry Blocks, Cement (bags), Sand (tons), Paint (liters), Flooring (m²), Doors (units), Windows (units) |
| **Cost Components** | Material Cost + Skilled Labour (35%) + Equipment/Scaffolding (8%) + Contingencies (5%) |
| **Currency** | Indian Rupees (INR ₹) |
| **Location Multipliers** | Pune (1.0×), Mumbai (1.25×), Delhi NCR (1.15×), Bengaluru (1.10×), Hyderabad (1.05×), Chennai (1.08×), Tier-2 City (0.90×) |
| **Quality Tiers** | Standard (1.0×), Premium (1.35×), Luxury (1.75×) |
| **Dynamic Recalculation** | Location and quality selector UI triggers live cost recalculation |
| **Visualizations** | Recharts pie/bar charts for cost distribution and category breakdowns |

### 3.6 — Construction Timeline Estimator

| Attribute | Detail |
|---|---|
| **Phases** | 10 construction phases from Site Mobilization through Handover |
| **Standards** | CPWD labor output standards, IS:456 concrete curing cycles |
| **Schedule Modes** | Standard, Fast-Track, Monsoon-Adjusted |
| **Outputs** | Total days, total months, critical path days, peak crew size, total man-days, per-phase Gantt-style breakdown |
| **Per Phase Data** | Duration, tasks, crew composition, inspection gates, critical path flag |

### 3.7 — PDF Report Generator

| Attribute | Detail |
|---|---|
| **Sections** | Executive Summary, Element Counts, Room Schedule, Quantity Takeoff, Cost Breakdown, AI Analysis Findings, Legal Disclaimer |
| **Generation** | Client-side via `jsPDF` + `html2canvas` |
| **Output** | Downloadable `.pdf` with preview modal |

### 3.8 — Instant Demo Mode

| Attribute | Detail |
|---|---|
| **Demo Project** | Pre-configured "Modern 2-Storey Residential Villa" with 25+ 3D elements |
| **Includes** | BOQ takeoffs, cost breakdown (~₹42.5 Lakhs), AI observations, timeline |
| **Offline Capability** | Demo works fully client-side even without backend connection (hardcoded `demoData.ts`) |

---

## 4. Non-Functional Requirements

| Requirement | Target |
|---|---|
| **Performance** | 3D viewer renders ≤ 2 seconds for 50 elements; API responses ≤ 500ms |
| **Browser Support** | Chrome, Firefox, Edge, Safari (latest 2 versions) |
| **Responsive Layout** | Mobile-aware (Tailwind responsive utilities), optimized for desktop use |
| **Security** | CORS configured; API key stored server-side via env vars; no client-side key exposure |
| **Offline Resilience** | Frontend gracefully degrades to demo data if backend is unavailable |
| **Database** | Zero-config SQLite by default; PostgreSQL-compatible for production |
| **Containerization** | Docker & Docker Compose support for one-command deployment |

---

## 5. Success Metrics

| Metric | Target |
|---|---|
| DWF upload-to-3D-render time | ≤ 5 seconds |
| Cost estimation accuracy vs. manual BOQ | Within ±15% for standard residential buildings |
| Demo project user engagement | First meaningful interaction within 30 seconds |
| AI analysis generation time | ≤ 3 seconds (local fallback), ≤ 10 seconds (OpenAI) |

---

## 6. Future Roadmap (v2.0+)

| Feature | Priority |
|---|---|
| Real DWG/DXF file support (via LibreDWG or ODA SDK) | High |
| Multi-user authentication & project sharing | High |
| PostgreSQL production deployment with migrations (Alembic) | Medium |
| Cloud deployment (AWS/GCP/Azure) with CI/CD pipeline | Medium |
| BIM/IFC file format support | Medium |
| Export 3D model to glTF/GLB | Low |
| Mobile-native companion app | Low |
| Multi-currency support beyond INR | Low |
