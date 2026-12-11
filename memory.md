# Project Memory & Decision Log

## AI-Based DWF Reader — Architectural Decisions, Context & Learnings

**Last Updated:** 2026-10-10  

---

## Purpose

This file captures **key architectural decisions, rationale, gotchas, and context** that should persist across development sessions. It serves as institutional memory for any developer (human or AI) working on this project.

---

## 1. Key Architectural Decisions

### Decision 001 — SQLite as Default Database
- **Date:** Project inception
- **Decision:** Use SQLite as the default database with zero-configuration setup.
- **Rationale:** The target audience includes students and individual engineers who need to run the app locally without installing PostgreSQL. SQLite provides instant setup with `create_all()`.
- **Trade-offs:** No concurrent write support, no production-grade features. PostgreSQL is supported via the `DATABASE_URL` env var for production use.
- **Migration path:** When PostgreSQL is needed, set `DATABASE_URL=postgresql://...` and add Alembic migrations.

### Decision 002 — AI Fallback Architecture (Dual-Path)
- **Date:** Project inception
- **Decision:** Every AI-dependent feature has both an OpenAI API path AND a local rule-engine fallback.
- **Rationale:** The `OPENAI_API_KEY` is optional. The app must be fully functional without any external API dependencies. This enables offline use, demo mode, and avoids hard dependency on OpenAI's availability.
- **Implementation:** `AIService.analyze_project()` tries OpenAI first (if key length > 10), then falls through to local heuristics. Chat similarly has pattern-matched local responses.
- **Important:** Never add an AI feature without its corresponding local fallback.

### Decision 003 — Frontend Demo Data Fallback
- **Date:** Project inception
- **Decision:** The frontend (`services/api.ts`) falls back to hardcoded demo data (`services/demoData.ts`) on every API call failure.
- **Rationale:** Allows the frontend to run completely standalone (e.g., `npm run dev` without the backend). Critical for frontend development velocity and demo scenarios.
- **Pattern:** Every `apiService` method wraps `fetch()` in `try/catch` and returns demo data in the `catch` block.
- **Important:** `demoData.ts` must be kept in sync with `types/index.ts` interfaces. Any new field added to a type must be reflected in the demo data.

### Decision 004 — Tab-Based Navigation (No Router)
- **Date:** v1.0.0
- **Decision:** Use React `useState` for page navigation (`currentTab: 'landing' | 'dashboard' | 'project'`) instead of React Router.
- **Rationale:** Simplified initial development. Only 3 "pages" exist, and deep-linking/back-button support was not a priority for v1.
- **Trade-offs:** No URL-based routing, no browser history support, no deep linking to specific projects.
- **Migration path:** Planned for v1.1 — add `react-router-dom` with routes `/`, `/dashboard`, `/project/:id`.

### Decision 005 — INR-Only Currency
- **Date:** Project inception
- **Decision:** All cost calculations are in Indian Rupees (₹) only.
- **Rationale:** Target market is Indian civil engineering and construction. Location multipliers are calibrated for Indian cities (Pune, Mumbai, Delhi NCR, Bengaluru, etc.).
- **Important:** Material rates in `CostEstimationEngine.DEFAULT_RATES` are INR market rates (e.g., ₹6,500/m³ for M25 concrete, ₹70/kg for Fe500 TMT steel). These are circa 2024 rates and should be periodically updated.

### Decision 006 — Client-Side PDF Generation
- **Date:** v1.0.0
- **Decision:** PDF reports are generated entirely client-side using `jsPDF` + `html2canvas`.
- **Rationale:** Avoids server-side PDF dependencies (like wkhtmltopdf or Puppeteer), keeps the backend lightweight, and works even without a backend connection.
- **Trade-offs:** PDF quality depends on browser rendering. Complex layouts may not render perfectly. Server-side generation (e.g., with WeasyPrint) would produce higher-quality PDFs.

### Decision 007 — Parametric Box Geometry for 3D
- **Date:** v1.0.0
- **Decision:** All 3D building elements are rendered as `<boxGeometry>` with dimensions from the parsed element data.
- **Rationale:** DWF files don't contain renderable mesh data directly. We generate simplified parametric representations from extracted dimensions (length, width, height, position).
- **Trade-offs:** Visual fidelity is approximate — elements look like colored boxes, not realistic architectural models. This is acceptable for quantity estimation and spatial understanding.
- **Future:** Support importing actual 3D mesh files (glTF, OBJ) for higher fidelity.

### Decision 008 — Static Method Pattern for Services
- **Date:** v1.0.0
- **Decision:** Service classes use `@staticmethod` methods instead of instance methods.
- **Rationale:** Services are stateless — they receive all inputs (including `db: Session`) as parameters. No need for instance state. This avoids unnecessary instantiation.
- **Pattern:** `CostEstimationEngine.calculate_project_cost(db, project_id, location, ...)` not `engine = CostEstimationEngine(); engine.calculate(...)`.

### Decision 009 — Minimal Architectural CAD Background Aesthetic
- **Date:** v1.0.1
- **Decision:** Kept exactly 2-3 subtle architectural background elements (blueprint grid, tower crane wireframe, 3D structural frame) at low opacity (0.16). Removed moving scanlines, floating HUD cards, and dense drafting overlays.
- **Rationale:** Prevents visual clutter and avoids an artificial "over-AI" look, maintaining high focus on the central CAD upload card and clean engineering professionalism.

---

## 2. Technical Gotchas & Warnings

### Gotcha 001 — DWF File Format Complexity
- **Context:** DWF (Design Web Format) is a proprietary Autodesk format. It's a PKZIP archive containing XML manifests and binary W2D/W3D streams.
- **Gotcha:** Most DWF files contain binary W2D/W3D streams that cannot be parsed with standard Python XML tools. The XML manifest may or may not contain useful structural data depending on the authoring software.
- **Mitigation:** `DWFParserService` first checks if the ZIP contains parseable XML manifests. If not, it generates intelligent heuristic fallback data from the filename and file structure, and notifies the user with clear diagnostics.

### Gotcha 002 — SQLAlchemy Deprecation Warning
- **Context:** The project imports `declarative_base` from `sqlalchemy.ext.declarative`.
- **Gotcha:** This import path is deprecated in SQLAlchemy 2.0+. The modern import is `from sqlalchemy.orm import DeclarativeBase`.
- **Impact:** Produces deprecation warnings in logs but does not break functionality.
- **Fix:** Update `database.py` to use the modern pattern:
  ```python
  from sqlalchemy.orm import DeclarativeBase
  class Base(DeclarativeBase):
      pass
  ```

### Gotcha 003 — datetime.utcnow() Deprecation
- **Context:** `Project.created_at` default uses `datetime.utcnow`.
- **Gotcha:** `datetime.utcnow()` is deprecated since Python 3.12. Use `datetime.now(datetime.timezone.utc)` instead.
- **Impact:** Works fine in Python 3.10–3.11, produces warnings in 3.12+.

### Gotcha 004 — Vite Proxy Not Configured
- **Context:** The frontend calls `/api/v1/...` using relative URLs.
- **Gotcha:** There is no `proxy` configuration in `vite.config.ts`. In development, API calls will fail with 404 unless the backend is running AND the browser is pointed at the backend's port OR a reverse proxy is configured.
- **Workaround:** Run backend on port 8000 and add to `vite.config.ts`:
  ```typescript
  server: {
    proxy: {
      '/api': 'http://localhost:8000'
    }
  }
  ```

### Gotcha 005 — Demo Data Synchronization
- **Context:** `demoData.ts` contains hardcoded demo data matching TypeScript interfaces.
- **Gotcha:** If you add a new required field to any TypeScript interface in `types/index.ts`, the demo data will cause a type error if not updated simultaneously.
- **Rule:** Always update `demoData.ts` in the same PR that modifies `types/index.ts`.

### Gotcha 006 — No .gitignore
- **Context:** The project root has no `.gitignore` file.
- **Risk:** `node_modules/`, `venv/`, `__pycache__/`, `dwf_ai.db`, `uploads/`, and `.env` may be accidentally committed.
- **Fix:** Create a `.gitignore` with standard Python + Node.js exclusions.

---

## 3. Rate Sheet Context (Cost Engine)

These rates power the cost estimation engine. They reflect Indian construction market rates (circa 2024).

| Material | Rate (₹) | Unit | Notes |
|---|---|---|---|
| Ready-Mix Concrete (M25) | 6,500 | m³ | Delivered price for urban India |
| Fe500 TMT Steel | 70 | kg | Market rate for branded TMT bars |
| AAC Blocks | 45 | per block | Fly-ash bricks / AAC alternative |
| PPC Cement | 450 | per bag (50kg) | Portland Pozzolana Cement |
| Sand | 1,800 | ton | Crushed/manufactured sand |
| Paint (Premium) | 350 | liter | Interior + exterior premium brand |
| Vitrified Flooring | 1,200 | m² | Mid-range vitrified tiles installed |
| Teak Doors | 18,000 | unit | Including frame and hardware |
| Toughened Windows | 12,000 | unit | Double-glazed toughened glass |

**Labour Cost Formula:** 35% of material cost (covers skilled + unskilled labour)  
**Equipment Cost:** 8% of material cost (scaffolding, cranes, concrete pumps)  
**Contingencies:** 5% of (material + labour + equipment)

**Location Multipliers:**
- Pune: 1.00× (base)
- Mumbai: 1.25× (premium metro)
- Delhi NCR: 1.15×
- Bengaluru: 1.10×
- Hyderabad: 1.05×
- Chennai: 1.08×
- Tier-2 City: 0.90× (discount)

---

## 4. Timeline Engine Context

The construction timeline engine uses **CPWD (Central Public Works Department)** labor output standards and **IS:456** concrete curing specifications.

**Key assumptions:**
- Standard residential building with concrete frame construction
- Indian construction labor productivity rates
- 10 phases from mobilization to handover
- 7-day minimum curing cycle for RCC elements (as per IS:456)
- Monsoon mode adds 30% duration buffer for rain delays
- Fast-track mode overlaps non-critical phases with 15% schedule compression

---

## 5. File Size Reference

| File | Size | Notes |
|---|---|---|
| `LandingPage.tsx` | ~24 KB | Largest frontend component (includes hero, features, team) |
| `demo_service.py` | ~21 KB | Contains 25+ hardcoded demo elements — intentionally large |
| `TimelineEstimator.tsx` | ~20 KB | Complex Gantt chart with phase details |
| `demoData.ts` | ~17 KB | Comprehensive demo data — must stay in sync with types |
| `PDFReportModal.tsx` | ~13 KB | Full PDF generation logic with html2canvas |
| `ai_service.py` | ~14 KB | Dual-path AI (OpenAI + local rules) + chat |
| `dwf_parser.py` | ~11 KB | DWF ZIP/XML parsing with fallback |
| `DwfUploader.tsx` | ~11 KB | Drag-and-drop upload with progress |
| `Viewer3D.tsx` | ~12 KB | Three.js canvas with controls + element selection |
| `timeline_engine.py` | ~11 KB | 10-phase schedule generator |

---

## 6. Dependency Notes

### Backend Dependencies
- `fastapi` — Core framework. Minimum v0.100 for Pydantic v2 support.
- `pydantic>=2.0.0` — **Must be v2+** for `model_validator` and `field_validator`.
- `sqlalchemy>=2.0.0` — Using legacy `declarative_base` style (see Gotcha 002).
- `openai>=1.0.0` — New client API (not legacy `openai.ChatCompletion.create()`).
- `pdfkit` — Listed in requirements but **not actively used** (PDF is client-side). Can be removed.
- `requests` — Used for OpenAI API calls (legacy pattern). Consider migrating to `openai` SDK client.

### Frontend Dependencies
- `@react-three/fiber` + `@react-three/drei` + `three` — Must stay version-aligned. Drei 9.x requires Fiber 8.x and Three.js 0.164.x.
- `recharts` — Used for cost distribution charts. Peer dependency requires React 18.
- `lucide-react` — Icon library. Only icon library used — do not mix.
- `jspdf` + `html2canvas` — PDF generation. `html2canvas` has known issues with CSS `backdrop-filter` (may render blank).

---

## 7. Decision Log (Chronological)

| Date | Decision | Rationale |
|---|---|---|
| Inception | Chose FastAPI over Flask/Django | Modern async support, automatic API docs, Pydantic v2 integration |
| Inception | Chose React + Vite over Next.js | SPA is sufficient; no SSR needed; faster dev builds |
| Inception | Chose Tailwind CSS over CSS-in-JS | Utility-first approach matches engineering tool aesthetic |
| Inception | Chose Three.js (R3F) over Babylon.js | Better React integration via `@react-three/fiber` ecosystem |
| Inception | Chose SQLite default over PostgreSQL | Zero-config setup for local/demo use |
| Inception | Chose INR currency only | Target market is Indian construction industry |
| v1.0.0 | Chose client-side PDF over server-side | No server dependency; works offline |
| v1.0.0 | Chose tab navigation over React Router | Simplicity for 3-page app; router planned for v1.1 |
| v1.0.0 | Added timeline engine | User feedback requested construction schedule estimation |
| v1.0.0 | Added demo mode with full data | Zero-friction onboarding — critical for showcasing at demos |
