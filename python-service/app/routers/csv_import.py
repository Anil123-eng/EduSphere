from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any
import csv, io
router = APIRouter(prefix="/csv", tags=["csv"])

class CSVRequest(BaseModel):
    csv_text: str
    required_columns: List[str]

@router.post("/import")
def import_csv(req: CSVRequest):
    reader = csv.DictReader(io.StringIO(req.csv_text))
    if not reader.fieldnames: raise HTTPException(400,"empty csv")
    missing = [c for c in req.required_columns if c not in reader.fieldnames]
    if missing: raise HTTPException(400, f"missing columns: {missing}")
    valid=[]; invalid=[]
    for i,row in enumerate(reader, start=2):
        if all(row.get(c) not in (None,"") for c in req.required_columns):
            valid.append(row)
        else:
            invalid.append({"row":i,"data":row,"error":"missing required value"})
    return {"valid_rows":valid,"invalid_rows":invalid,"valid_count":len(valid),"invalid_count":len(invalid)}
