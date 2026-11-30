from fastapi import APIRouter
from app.schemas.mcq import MCQRequest, MCQResult
router = APIRouter(prefix="/mcq", tags=["mcq"])

@router.post("/grade", response_model=MCQResult)
def grade(req: MCQRequest):
    score=0; max_score=0; details=[]
    for q in req.questions:
        max_score += q.marks
        correct = [o.id for o in q.options if o.is_correct]
        given = q.answer or []
        ok = len(given)>0 and sorted(given)==sorted(correct)
        if ok: score += q.marks
        details.append({"question_id":q.id,"correct":ok,"given":given,"correct_ids":correct})
    pct = (score/max_score*100) if max_score else 0
    return MCQResult(score=score, max_score=max_score, percentage=pct, details=details)
