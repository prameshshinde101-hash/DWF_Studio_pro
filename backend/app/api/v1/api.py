from fastapi import APIRouter
from app.api.v1.endpoints import cad, projects, elements, analysis, cost, chat, report, timeline

api_router = APIRouter()

api_router.include_router(cost.router, prefix="/projects", tags=["cost"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(elements.router, prefix="/projects", tags=["elements"])
api_router.include_router(analysis.router, prefix="/projects", tags=["analysis"])
api_router.include_router(timeline.router, prefix="/projects", tags=["timeline"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(report.router, prefix="/report", tags=["report"])

api_router.include_router(cad.router, prefix="/cad", tags=["CAD geometry"])
