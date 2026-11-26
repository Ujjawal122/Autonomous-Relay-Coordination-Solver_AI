from fastapi.testclient import TestClient
from app.main import app
from app.core.security import create_access_token

client = TestClient(app)

def get_auth_headers(username: str = "test_engineer") -> dict:
    token = create_access_token(data={"sub": "test_id_123", "username": username, "role": "engineer"})
    return {"Authorization": f"Bearer {token}"}

def test_health_check():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "online"

def test_miscoordinated_preset_unauthorized():
    response = client.get("/api/presets/miscoordinated")
    assert response.status_code == 401
    assert "Missing authentication credentials" in response.json()["detail"]

def test_miscoordinated_preset_authorized():
    headers = get_auth_headers()
    response = client.get("/api/presets/miscoordinated", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert "upstream_relay" in data
    assert "downstream_relay" in data
    assert data["upstream_relay"]["id"] == "R1"

def test_simulate_network_authorized():
    headers = get_auth_headers()
    preset = client.get("/api/presets/miscoordinated", headers=headers).json()
    response = client.post("/api/simulate", json=preset, headers=headers)
    assert response.status_code == 200
    result = response.json()
    assert "fault_analysis" in result
    assert "curves" in result
    assert "audit_report" in result
    assert result["operator"] == "test_engineer"
    # The default preset presents an Arc-Flash hazard (> 8 cal/cm²)
    assert "HAZARD" in result["audit_report"]["arc_flash_status"]
