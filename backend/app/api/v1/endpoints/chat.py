from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.ai_service import AIService

router = APIRouter()

@router.post("/", response_model=ChatResponse)
def chat_with_ai(req: ChatRequest, db: Session = Depends(get_db)):
    if not req.project_id or not req.message:
        raise HTTPException(status_code=400, detail="Project ID and message prompt are required.")

    reply_text = AIService.chat_with_assistant(db, req.project_id, req.message)

    return ChatResponse(
        reply=reply_text,
        project_id=req.project_id,
        sources_used=["Structural Geometry JSON", "Quantity Takeoff Engine", "Material Price Database"]
    )
