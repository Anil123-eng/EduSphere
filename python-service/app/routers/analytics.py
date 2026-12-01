from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List

router = APIRouter(prefix="/analytics", tags=["analytics"])

class LearnerProgress(BaseModel):
    learner_id: str
    completed_lessons: int = Field(ge=0)
    total_lessons: int = Field(ge=0)

class AnalyticsRequest(BaseModel):
    learners: List[LearnerProgress]
    at_risk_threshold: float = Field(default=50, ge=0, le=100)

@router.post("/cohort")
def cohort(req: AnalyticsRequest):
    if not req.learners:
        raise HTTPException(400, "learners must not be empty")
    percentages = []
    at_risk = []
    for learner in req.learners:
        if learner.completed_lessons > learner.total_lessons:
            raise HTTPException(400, f"invalid progress for {learner.learner_id}")
        percent = 100 * learner.completed_lessons / learner.total_lessons if learner.total_lessons else 0
        percentages.append(percent)
        if percent < req.at_risk_threshold:
            at_risk.append({"learner_id": learner.learner_id, "completion_percent": round(percent, 2)})
    average = round(sum(percentages) / len(percentages), 2)
    return {
        "learner_count": len(req.learners),
        "average_completion_percent": average,
        "at_risk_count": len(at_risk),
        "at_risk": at_risk,
    }
