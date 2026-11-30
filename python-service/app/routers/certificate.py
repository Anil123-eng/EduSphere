from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
router = APIRouter(prefix="/certificate", tags=["certificate"])

class CertInput(BaseModel):
    learner_name: str
    course_title: str
    score: float
    issued_date: Optional[str] = None

@router.post("/prepare")
def prepare(inp: CertInput):
    if inp.score < 0 or inp.score > 100: raise HTTPException(400,"invalid score")
    return {"certificate": {"learner": inp.learner_name, "course": inp.course_title, "score": inp.score, "issued_date": inp.issued_date}, "valid": True}
