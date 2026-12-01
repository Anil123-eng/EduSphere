from fastapi import FastAPI
from fastapi import HTTPException
from app.routers import mcq, rubric, csv_import, assignment, certificate, analytics
app = FastAPI(title="EduSphere Python Service", version="1.0")
app.include_router(mcq.router)
app.include_router(rubric.router)
app.include_router(csv_import.router)
app.include_router(assignment.router)
app.include_router(certificate.router)
app.include_router(analytics.router)
@app.get("/health")
def health(): return {"status":"ok"}
@app.get("/ready")
def ready(): return {"ready": True}
