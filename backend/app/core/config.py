import os
from pathlib import Path
from typing import List

BACKEND_DIR = Path(__file__).resolve().parents[2]

class Settings:
    PROJECT_NAME: str = "AI-Based DWF Reader"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./dwf_ai.db")
    
    # OpenAI / AI settings
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    AI_MODEL: str = os.getenv("AI_MODEL", "gpt-4o-mini")
    
    # Upload storage
    UPLOAD_DIR: str = str((BACKEND_DIR / os.getenv(
        "UPLOAD_DIR", str(Path.home() / ".local" / "share" / "dwf-studio" / "uploads")
    )).resolve())
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        origin.strip() for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
        ).split(",") if origin.strip()
    ]

settings = Settings()
