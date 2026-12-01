from fastapi import FastAPI
from fastapi.responses import Response
from app.routers import mcq, rubric, csv_import, assignment, certificate, analytics
app = FastAPI(title="EduSphere Python Service", version="1.0")
app.include_router(mcq.router)
app.include_router(rubric.router)
app.include_router(csv_import.router)
app.include_router(assignment.router)
app.include_router(certificate.router)
app.include_router(analytics.router)
@app.get("/")
def root():
    return {"service": "EduSphere assessment tools", "status": "ok", "docs": "/docs"}
@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return Response(status_code=204)
@app.get("/health")
def health(): return {"status":"ok"}
@app.get("/ready")
def ready(): return {"ready": True}
