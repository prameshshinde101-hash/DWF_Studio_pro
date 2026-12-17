# DWF Studio

![Python](https://img.shields.io/badge/Python-3.11%E2%80%933.13-3776AB?logo=python&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.13%2B%20%7C%2024%20LTS-339933?logo=node.js&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?logo=three.js&logoColor=white)

**View a CAD drawing as a built-up 3D building model beside the original flat sheet, then turn it into quantities, cost, timeline and a report.**

Open a DWG, DXF, DWF or DWFx file to inspect the reconstructed building next to its source drawing. The project dashboard uses the selected plan for its element register, quantities, cost takeoff, timeline and downloadable report. No API key or DWG converter is required.

<!-- Add a screenshot or GIF here, e.g. ![DWF Studio screenshot](docs/screenshot.png) -->

## Table of contents

- [Features](#features)
- [Quick start](#quick-start)
- [Run locally](#run-locally)
- [Docker Compose](#docker-compose)
- [Configuration](#configuration)
- [Analyze a building](#analyze-a-building)
- [Edit source geometry](#edit-source-geometry)
- [Geometry and limits](#geometry-and-limits)
- [API](#api)
- [Dependencies](#dependencies)
- [Testing](#testing)
- [Project review](#project-review)
- [License](#license)

## Features

- **Formats:** DWG, DXF, DWF and DWFx import, decoded locally.
- **3D reconstruction:** exterior, furniture and interior linework shown beside the original XY sheet.
- **Project dashboard:** Overview, Elements, Engineering Audit, Cost Takeoff, Timeline Estimator and BOQ Quantities from one shared element register.
- **BIM Copilot:** answers drawing-specific questions locally.
- **Source editor:** inspect layers, set per-layer extrusion heights and export the measured geometry.
- **Exports:** GLB, STL and OBJ models, plus a PDF report with the BOQ as CSV.
- **Samples:** **Open sample drawing** loads a mounting plate. The villa and its construction estimates are available through **Launch Demo**.

## Quick start

```sh
git clone https://github.com/<your-username>/DWF-Studio-pro-.git
cd DWF-Studio-pro-/backend
python3 -m venv "$HOME/.venvs/dwf-studio"
. "$HOME/.venvs/dwf-studio/bin/activate"
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Then open <http://127.0.0.1:8000/studio/>.

## Run locally

### Requirements

- Python 3.11–3.13
- Node.js 22.13+ or 24 LTS with npm (needed only for frontend development)
- A WebGL-capable browser for the interactive preview. Export works even when browser graphics initialization fails.

The verified development environment used Python 3.13 and Node 24. For faster dependency installation on a removable drive, copy the project to a local disk first.

### CAD service

Start the service from the `backend` directory (see [Quick start](#quick-start)). The included frontend build is served by this service at <http://127.0.0.1:8000/studio/>.

The standalone `dwf-ai-reader.html` file also uses this workspace when you select a drawing, so start the CAD service before using it.

### macOS launcher

After the one-time Python setup, double-click **Start DWF Studio.command**. It starts a local background service for the current login session, so you can close the launcher window. Run it again after a restart or logout.

If an open tab already shows **Drawing could not be opened** after a connection failure, return to that tab and click **Retry import** to use the file you already selected.

To stop the service started by the launcher, for example before ejecting the project drive:

```sh
launchctl remove local.dwf-studio.cad
```

### Frontend development

Start Vite in a second terminal:

```sh
cd frontend
npm ci --no-bin-links
npm run dev
```

Visit <http://localhost:5173>. API documentation is available at <http://127.0.0.1:8000/docs>.

> [!NOTE]
> On Windows, create a local environment with `py -m venv .venv` and activate it with `.venv\Scripts\activate`. If the project folder contains an older `venv` or `node_modules` directory, build a fresh environment from the manifests.

## Docker Compose

From the project directory:

```sh
docker compose -f docker/docker-compose.yml up --build
```

Open port 5173 for the frontend. The API is on port 8000. Compose routes the frontend's API requests to the backend service by its container name, and the legacy database and uploads use bind mounts.

> [!WARNING]
> The supplied Compose setup is for local development only.

## Configuration

Set these in the backend process environment.

| Variable | Purpose | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` | Optional legacy AI integration. A blank key selects the local rules. | blank |
| `AI_MODEL` | Optional model for the legacy AI integration. | – |
| `DATABASE_URL` | Database connection string. | SQLite at `backend/dwf_ai.db` when started as shown |
| `UPLOAD_DIR` | Directory for saved uploads. | – |
| `CORS_ORIGINS` | Comma-separated allowed origins. | – |
| `API_PROXY_TARGET` | Frontend proxy override for the backend address. | same-origin `/api` proxy |

## Analyze a building

Open a drawing in the studio, or drop it on the standalone HTML page, and choose **Open drawing in 3D**. The standalone page opens the drawing project in the same browser tab.

**3D Model** shows the reconstructed exterior beside the original XY sheet, including furniture and interior linework. Use **Source editor** to inspect or export the original measured geometry.

Check the drawing scale and **Building area** before using quantities, especially for published sheets or drawings containing multiple views. Layer names help identify walls, slabs, columns, beams and openings. For an unlabeled sheet, open **Layer assignments** and choose the role of the relevant layers. Wall contours and parallel lines supply footprints and measured widths. A single wall line uses the editable width. Existing elevations and native faces remain available.

**Default assumptions for a single flat plan**

| Setting | Value |
| --- | --- |
| Storeys | 1 |
| Storey height | 3,000 mm |
| Wall width | 200 mm |
| Slab thickness | 150 mm |

**Storeys using this plan** explicitly repeats a selected layout. A top slab can be added from a mapped floor outline. Confirm dimensions against the source before using a takeoff.

**Dashboard tabs**

- **Overview**, **Elements** and **Engineering Audit** describe the current reconstruction, measurements and assumptions.
- **Cost Takeoff**, **Timeline Estimator** and **BOQ Quantities** use the same element register. Rates and crew productivity are editable planning inputs.
- **BIM Copilot** answers drawing-specific questions locally.
- **Export Report** downloads a PDF and offers the BOQ as a CSV.

> [!IMPORTANT]
> The Engineering Audit covers drawing interpretation and quantity inputs. Structural capacity requires separate engineering calculations.

## Edit source geometry

1. **Load a drawing.** Drop a drawing into **Drawing source** or browse for one. Both `villa_chalet.dwg` and `modern_house.dwg` in this project open directly. Each selection clears the viewport and tracks the current import. Cancel or retry from the status panel. A sample is also available as [mounting-plate.dxf](frontend/public/samples/mounting-plate.dxf).
2. **Check units.** In **Drawing units**, the importer uses model-space units for CAD and published sheet units when available for DWF. Unitless geometry starts in millimeters with a notice. For a scaled paper drawing, enter the scale factor before export.
3. **Set heights per layer.** Blank height uses the profile's DXF thickness, or **10 mm** if absent. Enter a positive or negative height in millimeters, or **0** for a flat face. Height is measured from the profile's source elevation. Mixed thicknesses can coexist on one layer until you enter a layer-wide override. Conflicting thicknesses within one profile produce a flat face and an import note.
4. **Navigate the viewport.**
   - Drag to orbit, Shift-drag or right-drag to pan, and scroll or pinch to zoom.
   - Focus the canvas to use arrow keys for rotation, Shift+arrows for pan, +/− for zoom, and F to fit.
   - The camera selector includes isometric, top, front and right views.
   - Wireframe changes display only.
5. **Choose layers and export.** Use the eye controls to choose the layers to include. Export includes the visible drawing geometry and omits the viewport grid, outlines, lights and camera.

### Export formats

| Download | Axes and units | Content |
| --- | --- | --- |
| GLB | Y-up, meters | Triangle meshes, open curves and layer colors |
| STL | Z-up, numeric coordinates in mm | Triangle surfaces. Open lines are omitted. Uses text STL when single-precision binary coordinates would lose local detail. |
| OBJ | Z-up, numeric coordinates in mm | Named mesh and line objects, vertices, faces and line segments |

### Persistence

- Model settings live in the current browser visit. Navigating to Projects and back retains the drawing. Refreshing the workspace clears the open drawing.
- Direct imports use temporary server files.
- The standalone upload saves the original drawing and its measured geometry for reopening from Projects. The project upload dialog also saves DWF and DWFx files.
- Changes to model assumptions and rates last for the current project view.

## Geometry and limits

### Supported entities and processing

- Reads model-space `LINE`, `ARC`, `CIRCLE`, `LWPOLYLINE`, `POLYLINE`, `SPLINE`, `ELLIPSE`, `3DFACE` and `MESH` entities. DXF coordinates are converted to world space. Curved boundaries are tessellated, including polyline bulges.
- Joins endpoints on the same layer and elevation. A one-micron physical tolerance applies when units are known. It traces closed rings and uses nesting depth to distinguish holes from islands. An open or ambiguous contour remains visible as linework.
- Horizontal faces extrude along the drawing's Z axis. Sloped curves retain their vertices as 3D linework. Native mesh faces retain their original XYZ vertices, including warped quads during triangulation.

### Format notes

- **DWG** is decoded locally into DXF. Model-space curves and supported faces use the same pipeline as a DXF upload. On dense drawings, open paths remain linework and explicit closed contours can be extruded. For a wall plan, enter its actual height on the wall layer.
- **DWF and DWFx** can contain published sheet vectors, attached model-space DXF, or native 3D streams. The reader opens an embedded DXF when present. Otherwise it displays the first supported vector sheet and reports its units, sheet selection and omitted features. For W3D-only files, export mesh faces to DXF. Image-only and metadata-only files report an import error.

### Known limitations

- A flat plan supplies a footprint. Its elevations, wall thicknesses and relationships between different projections require CAD information or user input.
- Multiple drawing views are displayed in their source positions. The modeler does not reconstruct a part from orthographic views.
- Nested block references are expanded at their insertion positions.
- Paper-space layouts, dimensions, text and ACIS solids are outside the supported entity set.
- Imported surfaces or intersecting layer extrusions may need mesh repair or a boolean union for manufacturing.

### Limits

| Limit | Value |
| --- | --- |
| Upload size, DXF/DWG | 8 MiB |
| Upload size, DWF/DWFx | 32 MiB |
| Entities | 120,000 |
| Sampled points | 480,000 |
| Layers | 256 |
| Polygon cells | 4,000 |
| Vertices per polygon (including holes) | 8,192 |
| Concurrent drawing readers per API process | 2 |
| Processing time per drawing | 45 seconds |
| Viewer triangles | 500,000 |
| Viewer line segments | 250,000 |

## API

Interactive documentation is served at <http://127.0.0.1:8000/docs>.

| Endpoint | Description |
| --- | --- |
| `POST /api/v1/cad/parse` | Parse raw drawing bytes. Send a percent-encoded `X-Filename` header. |
| `POST /api/v1/projects/upload` | Save a supported drawing as a project. |
| `GET /api/v1/projects/{id}/geometry` | Return the model for a saved drawing. |
| `POST /api/v1/projects/open` | Used by the standalone form. Responds with a same-tab redirect to the saved project. |

A successful `cad/parse` response contains `detectedUnit`, `mmPerUnit`, `warnings` and `layers` in original drawing units. Each layer has profiles (outer ring, holes, elevation and optional thickness), 3D line strings and triangles. The browser applies units, scale, visibility and extrusion to the same source data for preview and download. Error responses carry a human-readable `detail`. Older projects reopen from the retained source file.

```sh
curl --fail-with-body -H 'X-Filename: mounting-plate.dxf' \
  -H 'Content-Type: application/octet-stream' \
  --data-binary @frontend/public/samples/mounting-plate.dxf \
  http://127.0.0.1:8000/api/v1/cad/parse
```

## Dependencies

**Drawing import**

| Library | Version | Used for |
| --- | --- | --- |
| dwgtodxf | 0.1.0 | DWG |
| ezdwf | 0.0.16 | DWF/DWFx |
| ezdxf | 1.4.3 | DXF entities |
| Shapely | 2.1.2 | Geometry operations |

**Frontend**

- Browser rendering, controls and the three exporters use **Three.js**.
- The frontend pins **jsPDF 4.2.1** and **Vite 7.3.8** and includes an npm lockfile.
- React, TypeScript, Tailwind, React Three Fiber, Drei, Recharts and Lucide.

**Backend**

- FastAPI, SQLAlchemy, Pydantic and SQLite.

## Testing

Backend, from `backend` with the virtual environment active:

```sh
python -m pytest -q tests
```

Frontend, from `frontend`:

```sh
npm run test:modeler
npm run build
```

To preview the production bundle with the API running:

```sh
npm run preview -- --host 127.0.0.1
```

For a static production host, configure the host's reverse proxy to forward `/api` to FastAPI.

## Project review

See [PROJECT_REVIEW.md](PROJECT_REVIEW.md) for the original findings, changes, test coverage and remaining work.

## License

Add a license for this project (for example, an MIT `LICENSE` file) and reference it here.
