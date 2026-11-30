from fastapi import FastAPI
from app.routers import mcq, rubric, csv_import, assignment, certificate
app = FastAPI(title="EduSphere Python Service")
app.include_router(mcq.router)
app.include_router(rubric.router)
app.include_router(csv_import.router)
app.include_router(assignment.router)
app.include_router(certificate.router)
@app.get("/health")
def health(): return {"status":"ok"}
