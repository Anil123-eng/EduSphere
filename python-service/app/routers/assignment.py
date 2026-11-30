from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional
router = APIRouter(prefix="/assignment", tags=["assignment"])

class AssignmentMeta(BaseModel):
    title: str
    max_score: float = 100
    due_date: Optional[str] = None
    allowed_types: Optional[list] = None

@router.post("/normalize")
def normalize(meta: AssignmentMeta):
    if meta.max_score <= 0: raise HTTPException(400,"max_score must be positive")
    return {"title": meta.title.strip(), "max_score": meta.max_score, "due_date": meta.due_date, "allowed_types": meta.allowed_types or ["text","file"]}
