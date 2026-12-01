from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_mcq_grading_success():
    response = client.post("/mcq/grade", json={"questions":[{"id":"q1","marks":2,"options":[{"id":"a","is_correct":True},{"id":"b","is_correct":False}],"answer":["a"]}]})
    assert response.status_code == 200
    assert response.json()["percentage"] == 100

def test_mcq_grading_invalid_marks_is_rejected():
    response = client.post("/mcq/grade", json={"questions":[{"id":"q1","marks":-1,"options":[],"answer":[]}]})
    assert response.status_code == 422

def test_rubric_failure_path():
    response = client.post("/rubric/aggregate", json={"criteria":[{"name":"analysis","score":6,"max_score":5}]})
    assert response.status_code == 400

def test_analytics_success_and_at_risk():
    response = client.post("/analytics/cohort", json={"at_risk_threshold":50,"learners":[{"learner_id":"l1","completed_lessons":1,"total_lessons":4},{"learner_id":"l2","completed_lessons":4,"total_lessons":4}]})
    assert response.status_code == 200
    assert response.json()["average_completion_percent"] == 62.5
    assert response.json()["at_risk_count"] == 1
