# Architecture Document

## AI-Based DWF Reader — System Architecture

**Version:** 1.0.0  
**Last Updated:** 2026-10-10  

---

## 1. System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                         USER (Browser)                          │
│  React 18 + TypeScript + Vite + Tailwind CSS + Three.js          │
│  └── SPA with client-side routing (tab-based navigation)         │
└────────────────────────────┬─────────────────────────────────────┘
                             │ HTTP REST (JSON)
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│                   FastAPI Backend (Python 3.10+)                 │
│  ├── API Layer (/api/v1/*)                                       │
│  ├── Service Layer (DWF Parser, AI Engine, Cost Engine, Timeline) │
│  ├── Data Layer (SQLAlchemy ORM + Pydantic v2 Schemas)           │
│  └── Database (SQLite default / PostgreSQL compatible)            │
└──────────────────────────────────────────────────────────────────┘
                             │
                     ┌───────┴───────┐
                     ▼               ▼
              ┌──────────┐   ┌──────────────┐
              │ SQLite DB │   │ OpenAI API   │
              │ dwf_ai.db │   │ (Optional)   │
              └──────────┘   └──────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Version |
|---|---|---|
| **Frontend Framework** | React + TypeScript | 18.3.x |
| **Build Tool** | Vite | 5.2.x |
| **Styling** | Tailwind CSS | 3.4.x |
| **3D Rendering** | Three.js + @react-three/fiber + @react-three/drei | 0.164.x / 8.16.x / 9.105.x |
| **Charts** | Recharts | 2.12.x |
| **Icons** | Lucide React | 0.378.x |
| **PDF Generation** | jsPDF + html2canvas | 2.5.x / 1.4.x |
| **Backend Framework** | FastAPI | ≥ 0.100.0 |
| **Python Runtime** | Python | 3.10+ |
| **ORM** | SQLAlchemy | ≥ 2.0.0 |
| **Validation** | Pydantic v2 | ≥ 2.0.0 |
| **ASGI Server** | Uvicorn | ≥ 0.22.0 |
| **Database** | SQLite (default) / PostgreSQL | — |
| **AI Integration** | OpenAI API (gpt-4o-mini) | ≥ 1.0.0 |
| **Containerization** | Docker + Docker Compose | — |

---

## 3. Backend Architecture

### 3.1 — Layer Diagram

```
backend/app/
├── main.py                     # FastAPI application entry point
├── core/
│   ├── config.py               # Settings (env vars, CORS, AI model config)
│   └── database.py             # SQLAlchemy engine, SessionLocal, Base, get_db()
├── models/                     # SQLAlchemy ORM models (DB tables)
│   ├── project.py              # Project, UploadedFile
│   ├── element.py              # DesignElement, Room
│   ├── cost.py                 # MaterialPrice, QuantityEstimate, CostEstimate
│   └── analysis.py             # AIAnalysis, Recommendation
├── schemas/                    # Pydantic v2 request/response schemas
│   ├── project.py              # ProjectCreate, ProjectResponse
│   ├── element.py              # ElementResponse
│   ├── cost.py                 # CostResponse, QuantityResponse
│   ├── analysis.py             # AnalysisResponse, RecommendationResponse
│   └── chat.py                 # ChatRequest, ChatResponse
├── api/v1/
│   ├── api.py                  # Router aggregator
│   └── endpoints/
│       ├── projects.py         # CRUD + upload + demo project
│       ├── elements.py         # 3D data retrieval
│       ├── analysis.py         # AI analysis trigger + results
│       ├── cost.py             # Cost calculation + recalculation
│       ├── timeline.py         # Construction timeline estimation
│       ├── chat.py             # AI chat assistant
│       └── report.py           # PDF report data
└── services/                   # Business logic layer
    ├── dwf_parser.py           # DWF file processing (ZIP → XML → entities)
    ├── ai_service.py           # AI analysis + chat (OpenAI + local fallback)
    ├── cost_engine.py          # Quantity takeoff + cost estimation
    ├── timeline_engine.py      # Construction schedule generator
    └── demo_service.py         # Pre-built demo project data
```

### 3.2 — Service Responsibilities

| Service | Responsibility |
|---|---|
| `DWFParserService` | Accepts `.dwf` uploads, decompresses ZIP archives, parses XML manifests, extracts 2D/3D structural elements. Returns `(success, parsed_data, diagnostic_message)`. On parse failure, generates intelligent heuristic fallback data. |
| `AIService` | Runs design analysis producing 4 sub-scores + overall health rating. Attempts OpenAI API first, falls back to deterministic local rule engine. Also handles context-grounded chat responses. |
| `CostEstimationEngine` | Performs physical quantity takeoff from element dimensions (concrete volume, steel weight, masonry blocks, etc.). Applies INR rate sheets with location and quality multipliers. Produces material, labour, equipment, and contingency cost breakdowns. |
| `ConstructionTimelineEngine` | Generates a 10-phase construction schedule based on element scale and building type. Supports standard, fast-track, and monsoon-adjusted modes. Outputs phase durations, crews, tasks, critical path, and inspection gates. |
| `DemoService` | Creates a pre-configured "Modern 2-Storey Residential Villa" with 25+ elements, BOQ, costs, AI analysis, and timeline for instant demo. |

---

## 4. Frontend Architecture

### 4.1 — Component Hierarchy

```
App.tsx (Root — tab-based SPA navigation)
├── Navbar.tsx                  # Top navigation bar with tab switching
├── LandingPage.tsx             # Hero section, feature cards, CTA buttons
├── DashboardPage.tsx           # Project overview, stats, recent projects
│   ├── OverviewCards.tsx       # KPI stat cards (projects, files, value, issues)
│   ├── RecentProjects.tsx      # Project list with click-to-open
│   └── QuickActions.tsx        # Upload / Demo action buttons
├── ProjectDetailPage.tsx       # Full project detail view (tabbed sections)
│   ├── Viewer3D.tsx            # Three.js canvas with orbit controls
│   │   └── BuildingMesh.tsx    # Parametric 3D mesh rendering per element
│   ├── ScoreCard.tsx           # AI analysis score display (4 sub + overall)
│   ├── RecommendationList.tsx  # Severity-tagged observation cards
│   ├── QuantityTable.tsx       # BOQ material quantities table
│   ├── CostBreakdown.tsx       # Cost breakdown with location/quality selectors
│   ├── CostCharts.tsx          # Recharts pie/bar charts for cost distribution
│   ├── TimelineEstimator.tsx   # Gantt-style construction timeline
│   ├── AiChatModal.tsx         # Slide-out AI chat drawer
│   └── PDFReportModal.tsx      # PDF preview + download modal
├── DwfUploader.tsx             # Global file upload modal (drag & drop)
└── Footer.tsx                  # Site footer
```

### 4.2 — State Management

- **No external state library** — uses React `useState` and `useEffect` at the `App.tsx` level.
- `currentTab` state drives tab-based navigation (`'landing' | 'dashboard' | 'project'`).
- `selectedProject` holds the active project object.
- `overviewData` holds dashboard KPI data.
- API service layer (`services/api.ts`) handles all backend communication with demo data fallback.

### 4.3 — API Communication Pattern

```typescript
// Every API call follows the graceful degradation pattern:
async function apiCall(): Promise<T> {
  try {
    const res = await fetch(`/api/v1/...`);
    if (res.ok) return await res.json();
  } catch (e) {
    console.warn("Backend unavailable, using demo data", e);
  }
  return DEMO_FALLBACK_DATA;
}
```

The frontend is **fully functional without the backend** using `services/demoData.ts`.

---

## 5. Data Models (Entity-Relationship)

```
┌─────────────┐       ┌──────────────────┐       ┌──────────────┐
│   Project    │──1:N──│  DesignElement    │       │     Room     │
│              │──1:N──│                  │       │              │
│ id (PK)      │       │ id (PK)          │       │ id (PK)      │
│ name         │       │ project_id (FK)  │       │ project_id   │
│ building_type│       │ element_type     │       │ name         │
│ location     │       │ floor_level      │       │ floor_level  │
│ quality_level│       │ start_x/y/z      │       │ area         │
│ num_floors   │       │ end_x/y/z        │       │ length/width │
│ total_area   │       │ length/width/    │       │ height       │
│ status       │       │ height/thickness │       │ room_type    │
│ is_demo      │       │ area/volume      │       └──────────────┘
│ created_at   │       │ material/color   │
└──────┬───────┘       └──────────────────┘
       │
       ├──1:N──┬─ UploadedFile (filename, file_path, file_size)
       ├──1:N──┬─ MaterialPrice (material_name, unit, base_rate, category)
       ├──1:N──┬─ QuantityEstimate (material_name, quantity, unit, formula)
       ├──1:N──┬─ CostEstimate (material/labour/equipment/misc/total_cost, cost_per_sqft)
       ├──1:N──┬─ AIAnalysis (overall/space/material/consistency/cost_score, summary)
       └──1:N──┬─ Recommendation (severity, category, title, recommendation)
```

---

## 6. API Contract Summary

All endpoints are prefixed with `/api/v1`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/projects/overview` | Dashboard summary (counts, total value) |
| `GET` | `/projects/` | List all projects |
| `POST` | `/projects/upload` | Upload DWF file → create project |
| `POST` | `/projects/demo` | Create/return demo project |
| `GET` | `/projects/{id}` | Get project details |
| `DELETE` | `/projects/{id}` | Delete project |
| `GET` | `/projects/{id}/3d-data` | Get 3D elements + rooms for viewer |
| `POST` | `/projects/{id}/analyze` | Trigger AI analysis |
| `GET` | `/projects/{id}/analysis` | Get analysis results |
| `POST` | `/projects/{id}/calculate-cost` | Trigger cost calculation |
| `GET` | `/projects/{id}/cost` | Get cost estimates |
| `GET` | `/projects/{id}/quantities` | Get quantity takeoff data |
| `GET` | `/projects/{id}/timeline` | Get construction timeline |
| `POST` | `/chat/` | AI chat message |
| `GET` | `/report/{id}` | Get report data for PDF generation |

---

## 7. Data Flow — DWF Upload Pipeline

```
User drops .dwf file
        │
        ▼
DwfUploader.tsx ──POST multipart──▶ /api/v1/projects/upload
        │                                   │
        │                          ┌────────▼────────┐
        │                          │ DWFParserService │
        │                          │  1. Validate ext │
        │                          │  2. Open ZIP     │
        │                          │  3. Find manifest│
        │                          │  4. Parse XML    │
        │                          │  5. Extract elems│
        │                          │  OR: Fallback    │
        │                          └────────┬────────┘
        │                                   │
        │                          ┌────────▼────────┐
        │                          │ Save to DB       │
        │                          │  - Project       │
        │                          │  - UploadedFile  │
        │                          │  - DesignElements│
        │                          │  - Rooms         │
        │                          └────────┬────────┘
        │                                   │
        │                          ┌────────▼────────┐
        │                          │ Auto-trigger:    │
        │                          │  - CostEngine    │
        │                          │  - AIService     │
        │                          │  - TimelineEngine│
        │                          └────────┬────────┘
        │                                   │
        ◀──── JSON Project response ────────┘
        │
ProjectDetailPage renders with:
  ├── 3D Viewer (elements)
  ├── AI Analysis (scores + recommendations)
  ├── Cost Breakdown (BOQ + charts)
  └── Timeline (phase schedule)
```

---

## 8. Deployment Topology

### Local Development

```bash
# Terminal 1 — Backend
cd backend && source venv/bin/activate
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend && npm run dev     # → http://localhost:5173
```

Vite proxies `/api` requests to `localhost:8000`.

### Docker Compose

```bash
cd docker && docker-compose up --build
```

| Service | Port | Image |
|---|---|---|
| `backend` | 8000 | Custom (FastAPI + Uvicorn) |
| `frontend` | 5173 | Custom (Vite dev server) |

Volumes mount `uploads/` and `dwf_ai.db` from the host for data persistence.

---

## 9. Security Considerations

| Concern | Mitigation |
|---|---|
| OpenAI API key exposure | Stored server-side in env var `OPENAI_API_KEY`; never sent to frontend |
| CORS | Configured in `config.py` with explicit origin whitelist + wildcard fallback |
| File upload attacks | Extension validation (`.dwf` only), ZIP integrity check before extraction |
| SQL injection | SQLAlchemy ORM with parameterized queries |
| XSS | React's built-in JSX escaping; no `dangerouslySetInnerHTML` usage |

---

## 10. Directory Structure

```
dwf-ai-reader/
├── README.md
├── .env.example
├── prd.md                      # Product Requirements Document
├── architecture.md             # This file
├── design.md                   # UI/UX Design System
├── rules.md                    # Development Rules & Conventions
├── task.md                     # Task Tracker
├── memory.md                   # Project Memory & Decisions Log
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── dwf_ai.db               # SQLite database (auto-created)
│   ├── uploads/                 # Uploaded DWF files
│   └── app/
│       ├── __init__.py
│       ├── main.py
│       ├── core/
│       ├── models/
│       ├── schemas/
│       ├── services/
│       └── api/v1/endpoints/
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── index.css
│       ├── types/index.ts
│       ├── services/
│       ├── utils/
│       ├── pages/
│       └── components/
│           ├── 3d/
│           ├── analysis/
│           ├── cost/
│           ├── dashboard/
│           ├── layout/
│           ├── report/
│           ├── timeline/
│           └── upload/
│
├── docker/
│   └── docker-compose.yml
│
└── data/                        # Sample data files
```
