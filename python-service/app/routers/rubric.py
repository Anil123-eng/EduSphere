from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import List
router = APIRouter(prefix="/rubric", tags=["rubric"])

class Criterion(BaseModel):
    name: str
    score: float
    weight: float = 1
    max_score: float = 5
class RubricRequest(BaseModel):
    criteria: List[Criterion]
class RubricResult(BaseModel):
    weighted_total: float
    max_weighted: float
    percentage: float

@router.post("/aggregate", response_model=RubricResult)
def aggregate(req: RubricRequest):
    wtot=0; wmax=0
    for c in req.criteria:
        if c.score<0 or c.score>c.max_score: 
            from fastapi import HTTPException
            raise HTTPException(400, f"score out of range for {c.name}")
        wtot += c.score*c.weight
        wmax += c.max_score*c.weight
    pct = (wtot/wmax*100) if wmax else 0
    return RubricResult(weighted_total=wtot, max_weighted=wmax, percentage=pct)
