# Project review and implementation notes

## Phase 1 · Review of the attached project

The original project is a local CAD construction-estimating prototype. It imports drawings, shows a parametric building, and estimates materials, cost and schedule. An optional AI service augments rules-based analysis and chat. Two separate interfaces implement portions of this workflow. The React app uses a Python API. The large standalone HTML page implements its own demo, viewer, chat and printable dossier.

The review covered the application sources, both entry points, manifests and container configuration. The database schema, binary CAD examples and media were inventoried. Bundled third-party dependency trees and platform metadata were treated as generated files. Project notes and agent templates describe intended workflows and older behavior. The findings below refer to application code from the original attachment.

| Path | Purpose |
| --- | --- |
| `backend/app/api/v1` | HTTP routes for projects, drawing validation and upload, geometry, estimates, design reviews, timelines and reports |
| `backend/app/core`, `models`, `schemas` | Configuration, SQLAlchemy persistence and Pydantic response contracts |
| `backend/app/services` | DWF parsing, parametric synthesis, sample villa, costing, schedule and AI/local rules |
| `backend/dwf_ai.db`, `uploads` | SQLite project data and uploaded drawing storage. The supplied database had nine empty tables. |
| `frontend/src/pages`, `components` | React/TypeScript landing page, dashboard, project detail, upload dialog, 3D viewer, analysis, costs, chat and report views |
| `frontend/src/services`, `types`, `utils` | API calls, demo fallbacks, parametric generator, TypeScript contracts and formatting |
| `frontend/public`, `data/demo` | Browser media and an empty demo-data directory. The original villa data lives in code. |
| `docker` and Dockerfiles | Local two-service deployment |
| `dwf-ai-reader.html` | Independent browser demonstration with inline styles and scripts |
| Root DWGs, presentation, portraits and video | Example files and presentation assets |
| Root Markdown, `adapters`, `scripts`, `.agent`, `.agents`, `.gsd`, `.gemini` | Product/design history, project workflow documents, templates, adapters and validation scripts |

### Findings from the original source

| Priority | Finding and original location | Outcome |
| --- | --- | --- |
| High | The DXF method read only LINE records, guessed units from coordinate magnitude, and replaced elevations with inferred building levels. Other paths synthesized a building from file size and name. `backend/app/services/dwf_parser.py:277`, `:378`, `:398` | DXF now goes through a separate measured-geometry importer. Legacy DWF estimates carry an illustrative-geometry notice. |
| High | Upload and validation read the whole file at once and included the client filename in a storage path. DWF XML extraction could expand large archive members. `backend/app/api/v1/endpoints/projects.py:148`, `:180` and `backend/app/services/dwf_parser.py:349`, `:547` | The new endpoint bounds streamed bytes and uses per-job temporary storage. DWF uploads now use generated storage names, bounded reads and archive expansion limits. |
| High for shared hosting | No authentication or project ownership checks. The CORS allowlist included a wildcard with credentials. `backend/app/core/config.py:20` and `backend/app/main.py:17` | CORS defaults to named local origins and the documented service ports bind to loopback. Access control and per-user quotas still need design before shared hosting. |
| High | The standalone upload and post-demo flows called missing functions. Chat and contact text were interpolated into HTML. `dwf-ai-reader.html:4643`, `:4702`, `:4473`, `:5598` | Standalone opens the real application for uploads. The local villa initializes directly. User text is handled safely and the contact action opens an email draft. |
| Medium | Client timers reported extraction stages before uploading. The local recovery action calculated a building from file size. API failures could return sample costs, quantities or analysis. `frontend/src/components/upload/DwfUploader.tsx:327`, `:389` and `frontend/src/services/api.ts:133`, `:173` | The actual import reports live stages and preserves the last successful drawing. DWF recovery is labeled illustrative. Some legacy service fallbacks still substitute sample data. |
| Medium | Cost and analysis routes handled nonexistent projects inconsistently. Some read paths created orphan records. Route ordering hid the global material-rates endpoint. `backend/app/api/v1/api.py` and its project/cost/analysis routes | Shared existence checks and route ordering are covered by API regressions. |
| Medium | Dashboard overview loaded all projects, repeatedly queried costs and counts, and hard-coded 14 issues. The project list also makes per-project queries. `backend/app/api/v1/endpoints/projects.py:22`, `:37`, `:91` | Overview now queries aggregates and orders recent projects. The full legacy list still needs pagination and grouped queries for larger portfolios. |
| Medium | The standalone viewer rendered continuously. The React building viewport used fixed desktop dimensions and a large shadow map. Upload failures, WebGL initialization and mobile controls had uneven feedback. `dwf-ai-reader.html:4776`, `:4919` and `frontend/src/components/3d/Viewer3D.tsx:76` | The modeler renders on demand, frames actual bounds, handles WebGL failure, and has keyboard and touch controls. The legacy React viewer also renders on demand and has mobile layer controls. |
| Medium | Compose proxied `/api` to the frontend container itself. The attached dependency folders were incomplete. There was no frontend lockfile or application regression suite. `frontend/vite.config.ts`, `frontend/package.json` and `docker/docker-compose.yml` | Configurable proxy, Compose service address, lockfile, clean setup instructions and focused tests were added. |
| Medium | The original npm dependency ranges resolved to a legacy PDF library and development server with registry advisories. | Updated jsPDF and Vite. The final npm registry audit reported zero known advisories for the locked frontend dependency tree at verification time. |
| Lower | Both contact forms reported delivery without a transport. The React lint script refers to an unconfigured ESLint toolchain. The Python app emits schema, ORM and datetime deprecation warnings. | Contact forms now prepare email drafts. Lint configuration and legacy Python modernization remain follow-up work. |

## Phase 2 · Real DXF geometry

The FastAPI importer reads drawing entities with ezdxf, converts object coordinates to world coordinates and uses Shapely to join planar boundaries and distinguish holes and islands. It returns profiles, linework, native faces, unit metadata and import notes. A time-limited worker isolates each job. Failed drawings produce an explicit error without a synthetic model or database record. An 8 MiB transport limit and geometry budgets bound the import.

The frontend builds a shared mesh representation for display and export. Curves remain inspectable when they cannot be extruded. Model authoring can use the original Z and native thickness, a millimeter layer override, or an explicitly flat surface. The sample mounting plate exercises a five-hole base, ribs and annular bosses at different elevations. The modeler and API treat DWG as a request to export DXF in a CAD tool.

## Phase 3 · Frontend

The default route opens the modeler. The responsive header also opens Projects, the original DWF reader and the legacy upload workflow. The modeler combines a drawing-source panel, unit and layer controls, a keyboard-accessible viewport, and three format-specific downloads. The persisted theme follows the operating-system preference on first use. Narrow screens place the viewport above the layer editor. The original villa, project analysis, bill of quantities, estimates, timeline, assistant and PDF reports remain accessible. Loading the 3D workspace and PDF tools on demand reduces the initial JavaScript payload.

## Verification and remaining work

- Python tests exercise DXF entities, holes and islands, inherited and conflicting thicknesses, unit conversion, negative extrusion normals, far-origin geometry, broken files, meshes, route precedence, absent projects and upload persistence.
- TypeScript compilation, a production Vite build and four frontend geometry/export tests exercise watertight extrusion, coordinate preservation, units, export filtering and GLB axis conversion.
- Local HTTP checks exercised a fresh database, the sample DXF, rejection paths, DWF upload, demo, report, analysis, rates, cost, timeline and chat. The local rules were used for AI testing.
- Chrome exercised drag-and-drop, unit-aware model import, height editing, layer visibility, wireframe, keyboard camera controls, DWG guidance, failed replacements, light/dark themes, mobile width and actual GLB/STL/OBJ downloads.
- In the React villa flow, Chrome opened the cost, timeline, information, assistant and report views. The PDF action produced a two-page A4 report. Both pages rendered, including the final disclaimer.
- The standalone villa was tested in Chrome with its external dependencies blocked. Its dashboard, quantities, schedule, chat, dossier and missing-WebGL feedback were exercised.
- Docker and a live OpenAI service were unavailable for verification. The Compose configuration is included. The application services were exercised locally.

The next geometry improvement is transformed block support for INSERT and nested blocks. For shared deployment, add user/project authorization and persistent job quotas. For the estimator, identify source measurements and illustrative values on each quantity, then remove the remaining silent demo substitutions. Add full-list pagination and automate representative browser workflows in CI as project volume grows.
