from pydantic import BaseModel
from typing import List, Optional

class Option(BaseModel):
    id: str
    is_correct: bool
class Question(BaseModel):
    id: str
    marks: float = 1
    options: List[Option]
    answer: Optional[List[str]] = None
class MCQRequest(BaseModel):
    questions: List[Question]
class MCQResult(BaseModel):
    score: float
    max_score: float
    percentage: float
    details: list
