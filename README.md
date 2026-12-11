# DWF Studio

Open a DWG, DXF, DWF or DWFx to view its built-up building model beside the original flat drawing. The project dashboard uses the selected plan for its element register, quantities, cost takeoff, timeline and downloadable report. **Open sample drawing** loads a mounting plate. The villa and its construction estimates are available through **Launch Demo**.

## Run locally

Use Python 3.11–3.13 and Node.js 22.13+ or 24 LTS with npm. The verified development environment used Python 3.13 and Node 24. Start from this project's directory. On the attached drive the directory is `/Volumes/MY PROJECTS/dwf-ai-reader`. For faster dependency installation on a removable drive, you can copy the project to a local disk.

Start the CAD service in a terminal. The included frontend build runs from this service.

```sh
cd "/Volumes/MY PROJECTS/dwf-ai-reader/backend"
python3 -m venv "$HOME/.venvs/dwf-studio"
. "$HOME/.venvs/dwf-studio/bin/activate"
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open [the local drawing workspace](http://127.0.0.1:8000/studio/). After the one-time Python setup, double-click **Start DWF Studio.command** on this Mac. It starts a local background service for the current login session, so you can close the launcher window. Run the launcher again after a restart or logout. If an open tab already shows **Drawing could not be opened** after a connection failure, return to that tab and click **Retry import** to use the file you already selected. The standalone HTML file also uses this workspace when you select a drawing.

To stop the service started by the Mac launcher, for example before ejecting the project drive, run `launchctl remove local.dwf-studio.cad` in Terminal.

For frontend development, start Vite in a second terminal.

```sh
cd "/Volumes/MY PROJECTS/dwf-ai-reader/frontend"
npm ci --no-bin-links
npm run dev
```

Visit [DWF Studio on port 5173](http://localhost:5173). The API documentation is available at [FastAPI docs](http://127.0.0.1:8000/docs). When working from an extracted copy, use that copy's `backend` and `frontend` directories. On Windows, create a local environment with `py -m venv .venv` and activate it using `.venv\Scripts\activate`. Build a fresh environment from the manifests if the attached drive contains an older `venv` or `node_modules` directory.

The modeler needs the CAD service and a WebGL-capable browser for the interactive preview. Export works even when browser graphics initialization fails. No API key or DWG converter is required. For the optional legacy AI integration, set `OPENAI_API_KEY` and optionally `AI_MODEL` in the backend process environment. A blank key selects the local rules. SQLite defaults to `backend/dwf_ai.db` when started as shown. `DATABASE_URL`, `UPLOAD_DIR` and comma-separated `CORS_ORIGINS` are configurable. The frontend uses a same-origin `/api` proxy. Set `API_PROXY_TARGET` to override the backend address.

### Docker Compose

From the project directory run `docker compose -f docker/docker-compose.yml up --build` and open port 5173. The local API is on port 8000. Compose routes the frontend's API requests to the backend service by its container name. The legacy database and uploads use bind mounts. The supplied Compose setup is for local development.

## Analyze a building

Open a drawing in the studio or drop it on the standalone HTML page and choose **Open drawing in 3D**. The standalone page opens the drawing project in the same browser tab. **3D Model** shows the reconstructed exterior beside the original XY sheet, including furniture and interior linework. Use **Source editor** to inspect or export the original measured geometry.

Check the drawing scale and **Building area** before using quantities, especially for published sheets or drawings containing multiple views. Layer names help identify walls, slabs, columns, beams and openings. For an unlabeled sheet, open **Layer assignments** and choose the role of the relevant layers. Wall contours and parallel lines supply footprints and measured widths. A single wall line uses the editable width. Existing elevations and native faces remain available.

The starting assumptions for a single flat plan are one storey, a 3,000 mm storey height, a 200 mm wall width and a 150 mm slab thickness. **Storeys using this plan** explicitly repeats a selected layout. A top slab can be added from a mapped floor outline. Confirm dimensions against the source before using a takeoff.

**Overview**, **Elements** and **Engineering Audit** describe the current reconstruction, measurements and assumptions. **Cost Takeoff**, **Timeline Estimator** and **BOQ Quantities** use the same element register. Rates and crew productivity are editable planning inputs. **BIM Copilot** answers drawing-specific questions locally. **Export Report** downloads a PDF and offers the BOQ as a CSV. Engineering audit covers drawing interpretation and quantity inputs. Structural capacity requires separate engineering calculations.

## Edit source geometry

1. Drop a drawing into **Drawing source** or browse for one. Both `villa_chalet.dwg` and `modern_house.dwg` in this project open directly. Each selection clears the viewport and tracks the current import. Cancel or retry from the status panel. The sample is also available as [mounting-plate.dxf](frontend/public/samples/mounting-plate.dxf).
2. Check **Drawing units**. The importer uses model-space units for CAD and published sheet units when available for DWF. Unitless geometry starts in millimeters with a notice. For a scaled paper drawing, enter the scale factor before export.
3. Inspect the layers. Blank height uses the profile's DXF thickness, or **10 mm** if absent. Enter a positive or negative height in millimeters, or **0** for a flat face. Height is measured from the profile's source elevation. Mixed thicknesses can coexist on one layer until you enter a layer-wide override. Conflicting thicknesses within one profile produce a flat face and an import note.
4. Drag to orbit, Shift-drag or right-drag to pan, and scroll or pinch to zoom. Focus the canvas to use arrow keys for rotation, Shift+arrows for pan, +/− for zoom, and F to fit. The camera selector includes isometric, top, front and right views. Wireframe changes display only.
5. Use the eye controls to choose the layers to include. Export includes the visible drawing geometry and omits the viewport grid, outlines, lights and camera.

| Download | Axes and units | Content |
| --- | --- | --- |
| GLB | Y-up, meters | Triangle meshes, open curves and layer colors |
| STL | Z-up, numeric coordinates in mm | Triangle surfaces. Open lines are omitted. Uses text STL when single-precision binary coordinates would lose local detail. |
| OBJ | Z-up, numeric coordinates in mm | Named mesh and line objects, vertices, faces and line segments |

Model settings live in this browser visit. Navigating to Projects and back retains the drawing. Refreshing the workspace clears the open drawing. Direct imports use temporary server files. The standalone upload saves the original drawing and its measured geometry for reopening from Projects. The project upload dialog also saves DWF and DWFx files. Changes to model assumptions and rates last for the current project view.

## Geometry and limits

- Reads model-space LINE, ARC, CIRCLE, LWPOLYLINE, POLYLINE, SPLINE, ELLIPSE, 3DFACE and MESH entities. DXF coordinates are converted to world space. Curved boundaries are tessellated, including polyline bulges.
- Joins endpoints on the same layer and elevation. A one-micron physical tolerance applies when units are known. It traces closed rings and uses nesting depth to distinguish holes from islands. An open or ambiguous contour remains visible as linework. Horizontal faces extrude along the drawing's Z axis. Sloped curves retain their vertices as 3D linework. Native mesh faces retain their original XYZ vertices, including warped quads during triangulation.
- A flat plan supplies a footprint. Its elevations, wall thicknesses and relationships between different projections require CAD information or user input. Multiple drawing views are displayed in their source positions. The modeler does not reconstruct a part from orthographic views. Nested block references are expanded at their insertion positions. Paper-space layouts, dimensions, text and ACIS solids are outside the supported entity set. Imported surfaces or intersecting layer extrusions may need mesh repair or a boolean union for manufacturing.
- **DWG** is decoded locally into DXF. Model-space curves and supported faces use the same pipeline as a DXF upload. On dense drawings, open paths remain linework and explicit closed contours can be extruded. For a wall plan, enter its actual height on the wall layer.
- **DWF and DWFx** can contain published sheet vectors, attached model-space DXF, or native 3D streams. The reader opens an embedded DXF when present. Otherwise it displays the first supported vector sheet and reports its units, sheet selection and omitted features. For W3D-only files, export mesh faces to DXF. Image-only and metadata-only files report an import error.
- Upload limits are 8 MiB for DXF/DWG and 32 MiB for DWF/DWFx. The geometry limits are 120,000 entities, 480,000 sampled points, 256 layers, 4,000 polygon cells and 8,192 vertices per polygon including holes. Two drawing readers can run per API process, with a 45-second processing limit per drawing. The viewer permits up to 500,000 triangles and 250,000 line segments.

## Integration

`POST /api/v1/cad/parse` accepts raw drawing bytes with a percent-encoded `X-Filename` header. A successful response contains `detectedUnit`, `mmPerUnit`, `warnings`, and `layers` in original drawing units. Each layer has profiles (outer ring, holes, elevation and optional thickness), 3D line strings and triangles. The browser applies units, scale, visibility and extrusion to the same source data for preview and download. Error responses carry a human-readable `detail`. `POST /api/v1/projects/upload` saves supported drawings, and `GET /api/v1/projects/{id}/geometry` returns the model for a saved drawing. The standalone form posts to `/api/v1/projects/open` and receives a same-tab redirect to the saved project. Older projects reopen from the retained source file.

```sh
curl --fail-with-body -H 'X-Filename: mounting-plate.dxf' \
  -H 'Content-Type: application/octet-stream' \
  --data-binary @frontend/public/samples/mounting-plate.dxf \
  http://127.0.0.1:8000/api/v1/cad/parse
```

## Dependencies and verification

Drawing import uses **dwgtodxf 0.1.0** for DWG, **ezdwf 0.0.16** for DWF/DWFx, **ezdxf 1.4.3** for DXF entities and **Shapely 2.1.2** for geometry operations. Browser rendering, controls and the three exporters use the existing **Three.js** dependency. The updated frontend pins **jsPDF 4.2.1** and **Vite 7.3.8** and includes an npm lockfile. React, TypeScript, Tailwind, React Three Fiber, Drei, Recharts, Lucide, FastAPI, SQLAlchemy, Pydantic and SQLite remain in use.

From `backend`, activate the virtual environment and run `python -m pytest -q tests`. From `frontend`, run `npm run test:modeler` and `npm run build`. For a local preview of the production bundle run `npm run preview -- --host 127.0.0.1` with the API running. For a static production host, configure the host's reverse proxy to forward `/api` to FastAPI.

Read [PROJECT_REVIEW.md](PROJECT_REVIEW.md) for the original findings, changes, test coverage and remaining work. The standalone `dwf-ai-reader.html` continues to offer the legacy villa demonstration and opens the selected file in the running local studio. Start the CAD service before using the standalone page to open a drawing.
# DWF-Studio-pro-
