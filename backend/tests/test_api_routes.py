"""Regression tests for HTTP routing, drawing isolation, and missing projects."""
import tempfile
import gzip
import json
import unittest
from contextlib import ExitStack
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1.api import api_router
from app.core.config import settings
from app.core.database import Base, get_db
from app.models.cost import CostEstimate, QuantityEstimate

SAMPLE = Path(__file__).resolve().parents[2] / "frontend/public/samples/mounting-plate.dxf"


class ApiRoutesTests(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        root = Path(scratch.name)
        engine = create_engine(f"sqlite:///{root / 'test.db'}")
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.sessions = sessionmaker(bind=engine)
        app = FastAPI()
        app.include_router(api_router, prefix="/api/v1")

        def test_db():
            with self.sessions() as session:
                yield session

        app.dependency_overrides[get_db] = test_db
        stack = ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(patch.object(settings, "UPLOAD_DIR", str(root)))
        stack.enter_context(patch.object(settings, "OPENAI_API_KEY", ""))
        self.client = stack.enter_context(TestClient(app))

    def test_missing_projects_cannot_create_costs_or_analysis(self):
        for action, name in (("get", "analysis"), ("post", "analyze"), ("get", "quantities"),
                             ("get", "cost-estimate"), ("post", "estimate-cost"), ("get", "elements"),
                             ("get", "recommendations")):
            with self.subTest(name=name):
                args = {"json": {}} if name == "estimate-cost" else {}
                result = getattr(self.client, action)("/api/v1/projects/absent/" + name, **args)
                self.assertEqual(result.status_code, 404)
        with self.sessions() as db:
            self.assertEqual(db.query(QuantityEstimate).count(), 0)
            self.assertEqual(db.query(CostEstimate).count(), 0)

    def test_material_rates_and_demo_project_routes(self):
        rates = self.client.get("/api/v1/projects/rates")
        self.assertEqual(rates.status_code, 200)
        self.assertGreater(len(rates.json()), 0)
        self.assertTrue(all(rate["base_rate"] > 0 for rate in rates.json()))
        villa = self.client.post("/api/v1/projects/demo").json()
        section = "/api/v1/projects/" + villa["id"]
        for suffix in ("", "/3d-data", "/quantities", "/analysis", "/timeline", "/cost-estimate"):
            self.assertEqual(self.client.get(section + suffix).status_code, 200, suffix)
        overview = self.client.get("/api/v1/projects/overview").json()
        self.assertEqual(overview["total_projects"], 1)
        self.assertEqual(overview["recent_projects"][0]["id"], villa["id"])

    def test_cad_import_is_stateless(self):
        def cad(name, data):
            return self.client.post("/api/v1/cad/parse", headers={"X-Filename": name}, content=data)
        result = cad("plate.dxf", SAMPLE.read_bytes())
        self.assertEqual(result.status_code, 200, result.text[:300])
        geometry = result.json()
        self.assertEqual(geometry["mmPerUnit"], 1)
        self.assertEqual({layer["name"] for layer in geometry["layers"]}, {"Base", "Bosses", "Ribs"})
        self.assertEqual(cad("empty.dxf", b"").status_code, 400)
        self.assertEqual(cad("board.dwg", b"AC1027").status_code, 422)
        self.assertEqual(cad("broken.dxf", b"bad drawing").status_code, 422)
        self.assertEqual(self.client.get("/api/v1/projects/").json(), [])

    def test_project_reopens_exact_drawing_and_rejects_metadata_only(self):
        def package(contents):
            buffer = BytesIO()
            with ZipFile(buffer, "w") as archive:
                archive.writestr("manifest.xml", "<manifest><wall/></manifest>")
                if contents:
                    archive.writestr("resources/plate.dxf", contents)
            return buffer.getvalue()

        upload_url = "/api/v1/projects/upload"
        invalid = self.client.post(upload_url, files={"file": ("plan.dwf", package(None))})
        self.assertEqual(invalid.status_code, 422, invalid.text[:300])
        self.assertEqual(self.client.get("/api/v1/projects/").json(), [])
        payload = package(SAMPLE.read_bytes())
        saved = self.client.post(upload_url, files={"file": ("plan.dwf", payload)})
        self.assertEqual(saved.status_code, 200, saved.text[:300])
        project = saved.json()["project"]
        self.assertEqual(project["is_demo"], 0)
        self.assertEqual(project["status"], "Imported")
        project_url = "/api/v1/projects/" + project["id"]
        model = self.client.get(project_url + "/geometry")
        self.assertEqual(model.status_code, 200, model.text[:300])
        direct = self.client.post("/api/v1/cad/parse", content=payload, headers={"X-Filename": "plan.dwf"})
        self.assertEqual(direct.status_code, 200, direct.text[:300])
        self.assertEqual(model.json(), direct.json())
        self.assertEqual({layer["name"] for layer in model.json()["layers"]}, {"Base", "Bosses", "Ribs"})
        self.assertEqual(self.client.get(project_url + "/3d-data").status_code, 409)
        self.assertEqual(self.client.get("/api/v1/projects/missing/geometry").status_code, 404)

    def test_html_upload_opens_its_saved_project_or_shows_a_drawing_error(self):
        url = "/api/v1/projects/open"
        bad = self.client.post(url, files={"file": ("empty.dxf", b"")}, follow_redirects=False)
        self.assertEqual(bad.status_code, 303)
        self.assertTrue(bad.headers["location"].startswith("/studio/#import-error?"))
        saved = self.client.post(url, files={"file": ("plate.dxf", SAMPLE.read_bytes())}, follow_redirects=False)
        self.assertEqual(saved.status_code, 303)
        location = saved.headers["location"]
        self.assertTrue(location.startswith("/studio/#project/proj_"))
        project = self.client.get("/api/v1/projects/" + location.rsplit("/", 1)[1]).json()
        self.assertEqual(project["name"], "plate.dxf")
        self.assertEqual(project["is_demo"], 0)

    def test_upload_recreates_missing_storage_and_reopens_geometry(self):
        with tempfile.TemporaryDirectory() as root:
            storage = Path(root) / "missing" / "uploads"
            with patch.object(settings, "UPLOAD_DIR", str(storage)):
                saved = self.client.post("/api/v1/projects/upload", files={"file": ("plate.dxf", SAMPLE.read_bytes())})
                self.assertEqual(saved.status_code, 200, saved.text[:300])
                project_id = saved.json()["project"]["id"]
                self.assertTrue(storage.is_dir())
                self.assertEqual(len(list(storage.glob("*.dxf"))), 1)
                caches = list(storage.glob("*.geometry.json.gz"))
                self.assertEqual(len(caches), 1)
                geometry = self.client.get("/api/v1/projects/" + project_id + "/geometry")
                self.assertEqual(geometry.status_code, 200, geometry.text[:300])
                self.assertTrue(geometry.json()["layers"])
                self.assertEqual(json.loads(gzip.decompress(caches[0].read_bytes())), geometry.json())
                legacy = caches[0].with_suffix("")
                legacy.write_bytes(gzip.decompress(caches[0].read_bytes()))
                caches[0].unlink()
                reopened = self.client.get("/api/v1/projects/" + project_id + "/geometry")
                self.assertEqual(reopened.status_code, 200)
                self.assertEqual(reopened.json(), geometry.json())
