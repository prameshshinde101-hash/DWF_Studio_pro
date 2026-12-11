# Development Rules & Conventions

## AI-Based DWF Reader — Coding Standards & Project Rules

**Version:** 1.0.0  
**Last Updated:** 2026-10-10  

---

## 1. General Principles

- **No silent failures.** Every `catch` block must log context (function name, input, error). Never swallow exceptions with empty `catch` blocks.
- **Graceful degradation.** The frontend must remain fully functional without the backend by falling back to `demoData.ts`.
- **Engineering disclaimer.** Every AI-generated output must carry the standard disclaimer: *"AI-generated observations are for preliminary planning and decision support only and must be verified by a qualified architect/structural engineer."*
- **Metric system.** All dimensions are in **meters** internally. Display may convert to feet/inches for user preference but storage is always metric.
- **Currency.** All monetary values are in **Indian Rupees (INR ₹)**. No multi-currency support yet.

---

## 2. Backend Rules (Python / FastAPI)

### 2.1 — Python Standards

| Rule | Detail |
|---|---|
| **Python Version** | 3.10+ (use type hints, `match` statements, `|` union syntax allowed) |
| **Formatter** | Follow PEP 8. Line length ≤ 120 characters. |
| **Type Hints** | Required on all function signatures (params + return types). |
| **Docstrings** | Required on all classes and public methods. Use triple-double-quote style. |
| **Imports** | Standard library → third-party → local. One blank line between groups. |

### 2.2 — FastAPI Conventions

| Rule | Detail |
|---|---|
| **Router prefix** | All API routes live under `/api/v1/`. Router aggregation happens in `api/v1/api.py`. |
| **Endpoint naming** | Use kebab-case for URL paths (e.g., `/3d-data`, `/calculate-cost`). |
| **Response models** | Use Pydantic v2 schemas for all responses. Never return raw ORM objects. |
| **Dependency injection** | Use `Depends(get_db)` for database sessions. Never create sessions manually in endpoints. |
| **Error handling** | Use `HTTPException` with appropriate status codes (400, 404, 500). Include descriptive `detail` messages. |
| **CORS** | Configured in `core/config.py`. Do not hardcode CORS in endpoints. |

### 2.3 — Database Rules

| Rule | Detail |
|---|---|
| **ORM** | SQLAlchemy 2.0+ style. Use `DeclarativeBase` (`Base` from `core/database.py`). |
| **Primary Keys** | Use UUID strings (`str` type), generated via `uuid.uuid4()`. |
| **Foreign Keys** | Always include `ondelete="CASCADE"` on foreign key constraints. |
| **Relationships** | Define bidirectional relationships with `cascade="all, delete-orphan"`. |
| **Migrations** | Currently using `create_all()` auto-migration. When adding Alembic, never modify models without a migration script. |
| **Default DB** | SQLite (`dwf_ai.db`). Must remain zero-config with no setup required. |

### 2.4 — Service Layer Rules

| Rule | Detail |
|---|---|
| **Business logic placement** | All business logic lives in `services/`. Endpoints only handle HTTP concerns (request parsing, response formatting). |
| **Service methods** | Use `@staticmethod` for stateless operations. Pass `db: Session` explicitly. |
| **AI fallback** | Always implement a local rule-engine fallback for any AI-dependent feature. Never make AI availability a hard requirement. |
| **Calculations** | Document formulas in comments. Use descriptive variable names (e.g., `total_concrete_volume_m3`, not `tcv`). |

---

## 3. Frontend Rules (React / TypeScript)

### 3.1 — TypeScript Standards

| Rule | Detail |
|---|---|
| **Strict mode** | TypeScript strict mode enabled. No `any` types in production code (allowed in `extra_properties` from API). |
| **Interfaces** | Define all data shapes in `types/index.ts`. Use `interface` for object shapes, `type` for unions/intersections. |
| **Component typing** | All components must be typed as `React.FC` or `React.FC<Props>`. |
| **Null safety** | Always handle `null` / `undefined` cases. Use optional chaining (`?.`) and nullish coalescing (`??`). |

### 3.2 — Component Conventions

| Rule | Detail |
|---|---|
| **File naming** | PascalCase for components (e.g., `CostBreakdown.tsx`). camelCase for utilities and services. |
| **One component per file** | Each `.tsx` file exports one primary component. |
| **Component structure** | Props interface → Component function → Hooks → Handlers → JSX return. |
| **Folder organization** | Group by feature domain: `3d/`, `analysis/`, `cost/`, `dashboard/`, `layout/`, `report/`, `timeline/`, `upload/`. |
| **No inline styles** | Use Tailwind CSS utility classes exclusively. No `style={{}}` attributes. |

### 3.3 — State Management Rules

| Rule | Detail |
|---|---|
| **Library** | No external state management library (no Redux, Zustand, etc.). Use React `useState` + `useEffect`. |
| **Global state** | Managed at `App.tsx` level and passed via props. |
| **API data** | Fetched via `services/api.ts`. Always falls back to demo data on error. |
| **Local state** | Component-scoped `useState` for UI state (modals, toggles, active tabs). |

### 3.4 — API Service Rules

| Rule | Detail |
|---|---|
| **Base URL** | Use relative paths (`/api/v1/...`). Vite proxy handles forwarding in dev. |
| **Error handling** | Every API call must have a `try/catch` with console warning and demo data fallback. |
| **Demo data** | All fallback data lives in `services/demoData.ts`. Must mirror the exact TypeScript interfaces. |
| **No Axios** | Use native `fetch` API. No external HTTP libraries. |

### 3.5 — Styling Rules

| Rule | Detail |
|---|---|
| **Framework** | Tailwind CSS 3.4.x. |
| **Theme** | Dark theme (`bg-slate-950`, `text-slate-100`). Accent color: sky/cyan. |
| **Responsiveness** | Use Tailwind responsive prefixes (`sm:`, `md:`, `lg:`). Desktop-first but mobile-aware. |
| **Custom CSS** | Only in `index.css` for global resets and Tailwind directives. No component-level `.css` files. |
| **Icons** | Lucide React exclusively. No mixing icon libraries. |
| **Font** | System font stack (`font-sans`). No custom Google Fonts currently. |

---

## 4. 3D Rendering Rules

| Rule | Detail |
|---|---|
| **Library** | React Three Fiber (`@react-three/fiber`) + Drei helpers (`@react-three/drei`). |
| **Geometry** | Use `<boxGeometry>` for parametric building elements. Dimensions from element data. |
| **Colors** | Color-coded by element type. Selection highlight uses emissive glow (`emissive` + `emissiveIntensity`). |
| **Performance** | Cap at rendering ≤ 100 elements simultaneously. Implement frustum culling for larger models. |
| **Camera** | OrbitControls with preset positions for Iso/Top/Front/Side views. |

---

## 5. File Upload Rules

| Rule | Detail |
|---|---|
| **Accepted format** | `.dwf` files only (validated both client-side and server-side). |
| **Max file size** | No hard limit currently; recommend ≤ 50 MB for performance. |
| **Storage** | Files saved to `backend/uploads/` directory. |
| **Processing** | Synchronous processing during upload request. For large files, consider async queue in v2. |

---

## 6. Git & Version Control

| Rule | Detail |
|---|---|
| **Branch strategy** | `main` for stable releases. Feature branches: `feature/<name>`. Bug fixes: `fix/<name>`. |
| **Commit messages** | Use conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`. |
| **Ignored files** | `node_modules/`, `venv/`, `__pycache__/`, `*.db`, `uploads/`, `.env` |
| **Documentation** | Update relevant `.md` docs (this file, `prd.md`, `architecture.md`) when architecture changes. |

---

## 7. Testing Rules

| Rule | Detail |
|---|---|
| **Backend testing** | Use `pytest`. Test files in `backend/tests/`. |
| **Frontend testing** | Not yet configured. Plan: Vitest + React Testing Library. |
| **API testing** | Use FastAPI's built-in `/docs` (Swagger UI) for manual testing. |
| **Demo validation** | Demo project must always load successfully — it's the primary QA gate. |

---

## 8. Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | No | `sqlite:///./dwf_ai.db` | Database connection string |
| `OPENAI_API_KEY` | No | `""` (empty) | OpenAI API key; empty = local fallback |
| `AI_MODEL` | No | `gpt-4o-mini` | OpenAI model to use |
| `PORT` | No | `8000` | Backend server port |
| `UPLOAD_DIR` | No | `./uploads` | File upload directory |

All env vars are **optional**. The system must run with zero configuration out of the box.
