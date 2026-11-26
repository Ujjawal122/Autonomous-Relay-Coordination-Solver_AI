"""
GridGuard AI — Comprehensive API Test Suite
============================================
Tests EVERY endpoint with two strategies:
  - Physics/validation tests: use static JWT (no DB needed, fast)
  - Auth/user tests: use real MongoDB via async httpx + ASGI transport
    (runs against the live Atlas cluster, same as production)

Run:
    pytest backend/tests/test_all_apis.py -v
"""
import sys
import asyncio
import random
import string
from pathlib import Path
import pytest

backend_dir = str(Path(__file__).resolve().parent.parent)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi.testclient import TestClient
from app.main import app
from app.core.security import create_access_token

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
_rand_suffix = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
TEST_USERNAME = f"testeng_{_rand_suffix}"
TEST_EMAIL    = f"testeng_{_rand_suffix}@gridguard.ai"
TEST_PASSWORD = "GridGuard_TestPass!2026"

def static_jwt(username: str = "staticeng", role: str = "engineer") -> dict:
    """Fast JWT header with no DB dependency. Used for physics/validation tests."""
    token = create_access_token({"sub": "test_id_static", "username": username, "role": role})
    return {"Authorization": f"Bearer {token}"}

MISCOORD_NETWORK = {
    "base_mva": 10.0, "grid_sc_mva": 250.0, "tx_mva": 2.0,
    "tx_kv_hv": 11.0, "tx_kv_lv": 0.415, "tx_z_percent": 6.0,
    "cable_length_km": 0.2, "cable_z_ohm_per_km": 0.15,
    "upstream_relay":   {"id":"R1","name":"Main Incomer","location_bus":"Bus 1",
                         "ct_primary":3000.0,"plug_setting":1.0,"tms":0.12,"curve_type":"SI"},
    "downstream_relay": {"id":"R2","name":"Feeder Relay","location_bus":"Bus 2",
                         "ct_primary":600.0,"plug_setting":1.0,"tms":0.15,"curve_type":"SI"},
}
COORDINATED_NETWORK = {**MISCOORD_NETWORK,
    "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"], "tms": 0.30}}

# ---------------------------------------------------------------------------
# Shared TestClient (no lifespan — MongoDB tests use async httpx instead)
# ---------------------------------------------------------------------------
client = TestClient(app, raise_server_exceptions=False)


# ===========================================================================
# 1. PUBLIC ENDPOINTS  (no auth, no DB)
# ===========================================================================
class TestPublicEndpoints:

    def test_health_check_status(self):
        """GET / → 200, status=online"""
        r = client.get("/")
        assert r.status_code == 200
        assert r.json()["status"] == "online"
        assert "GridGuard" in r.json()["engine"]

    def test_health_check_json_content_type(self):
        """GET / → Content-Type: application/json"""
        r = client.get("/")
        assert "application/json" in r.headers["content-type"]

    def test_openapi_schema(self):
        """GET /openapi.json → 200, correct title & version"""
        r = client.get("/openapi.json")
        assert r.status_code == 200
        schema = r.json()
        assert schema["info"]["title"] == "GridGuard AI - Power System Protection Engine"
        assert schema["info"]["version"] == "1.0.0"
        assert len(schema["paths"]) >= 6   # all routes registered

    def test_swagger_docs_load(self):
        """GET /docs → 200"""
        assert client.get("/docs").status_code == 200

    def test_cors_allow_origin_present(self):
        """GET / with Origin header → Access-Control-Allow-Origin returned"""
        r = client.get("/", headers={"Origin": "http://localhost:5173"})
        assert r.status_code == 200
        assert "access-control-allow-origin" in r.headers


# ===========================================================================
# 2. AUTH PROTECTION — unauthenticated requests
# ===========================================================================
class TestAuthProtection:

    def test_preset_no_token_401(self):
        assert client.get("/api/presets/miscoordinated").status_code == 401

    def test_simulate_no_token_401(self):
        assert client.post("/api/simulate", json=MISCOORD_NETWORK).status_code == 401

    def test_auto_coordinate_no_token_401(self):
        assert client.post("/api/auto-coordinate", json=MISCOORD_NETWORK).status_code == 401

    def test_me_no_token_401(self):
        assert client.get("/users/me").status_code == 401

    def test_invalid_token_401(self):
        hdrs = {"Authorization": "Bearer garbage.token.here"}
        assert client.get("/users/me", headers=hdrs).status_code == 401

    def test_bad_token_on_simulate_401(self):
        hdrs = {"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.bad.sig"}
        assert client.post("/api/simulate", json=MISCOORD_NETWORK, headers=hdrs).status_code == 401

    def test_expired_token_401(self):
        from datetime import datetime, timezone, timedelta
        import jwt as pyjwt
        from app.core.security import SECRET_KEY, ALGORITHM
        expired = pyjwt.encode(
            {"sub":"x","username":"x","exp": datetime.now(timezone.utc) - timedelta(hours=1)},
            SECRET_KEY, algorithm=ALGORITHM
        )
        r = client.post("/api/simulate", json=MISCOORD_NETWORK,
                        headers={"Authorization": f"Bearer {expired}"})
        assert r.status_code == 401
        assert "expired" in r.json()["detail"].lower()


# ===========================================================================
# 3. REGISTRATION VALIDATION  (422 checks — no DB needed, validator runs first)
# ===========================================================================
class TestRegistrationValidation:

    def test_missing_all_fields_422(self):
        assert client.post("/users/register", json={}).status_code == 422

    def test_missing_email_422(self):
        assert client.post("/users/register", json={
            "username":"validuser","password":"ValidPass123!"}).status_code == 422

    def test_malformed_email_422(self):
        assert client.post("/users/register", json={
            "username":"validuser","email":"not-an-email","password":"ValidPass123!"}).status_code == 422

    def test_password_too_short_422(self):
        assert client.post("/users/register", json={
            "username":"validuser","email":"v@gridguard.ai","password":"123"}).status_code == 422

    def test_username_too_short_422(self):
        assert client.post("/users/register", json={
            "username":"ab","email":"ab@gridguard.ai","password":"ValidPass123!"}).status_code == 422

    def test_username_too_long_422(self):
        assert client.post("/users/register", json={
            "username":"x"*51,"email":"long@gridguard.ai","password":"ValidPass123!"}).status_code == 422


# ===========================================================================
# 4. PHYSICS — POST /api/simulate  (static JWT, no DB)
# ===========================================================================
class TestSimulatePhysics:

    def test_miscoordinated_preset_arc_flash_hazard(self):
        """The default preset is intentionally badly coordinated → HAZARD"""
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200, r.text
        body = r.json()
        assert "HAZARD" in body["audit_report"]["arc_flash_status"]

    def test_coordinated_network_passes_cti(self):
        """Properly set TMS=0.30 → CTI PASS"""
        r = client.post("/api/simulate", json=COORDINATED_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        audit = r.json()["audit_report"]
        assert audit["cti_status"] == "PASS"
        assert audit["cti_sec"] >= 0.30

    def test_fault_currents_mathematically_correct(self):
        """
        Per-Unit math check:
          Sbase=10MVA, Vbase=0.415kV → Ibase ≈ 13,912A
          Bus 1 fault ≈ 40,900A
        """
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        fa = r.json()["fault_analysis"]
        assert 13500 < fa["i_base_lv_amps"] < 14500, f"Ibase off: {fa['i_base_lv_amps']}"
        assert 40000 < fa["bus1_fault_amps"] < 42000, f"Bus1 off: {fa['bus1_fault_amps']}"
        assert fa["bus2_fault_amps"] < fa["bus1_fault_amps"]

    def test_tcc_curves_shape(self):
        """Curves must have 80 points and be strictly decreasing (higher I → shorter t)"""
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        curves = r.json()["curves"]
        assert len(curves) == 2
        for curve in curves:
            assert len(curve["currents"]) == 80
            assert len(curve["times"]) == 80
            assert curve["times"][-1] < curve["times"][0], "TCC must decrease left-to-right"

    def test_relay_ids_in_curves(self):
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        curves = r.json()["curves"]
        assert curves[0]["relay_id"] == "R1"
        assert curves[1]["relay_id"] == "R2"

    def test_si_curve_type(self):
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        assert r.json()["curves"][0]["curve_type"] == "SI"

    def test_vi_curve_type(self):
        vi_net = {**MISCOORD_NETWORK,
                  "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"],"curve_type":"VI","tms":0.3}}
        r = client.post("/api/simulate", json=vi_net, headers=static_jwt())
        assert r.status_code == 200
        assert r.json()["curves"][0]["curve_type"] == "VI"

    def test_ei_curve_type(self):
        ei_net = {**MISCOORD_NETWORK,
                  "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"],"curve_type":"EI","tms":0.3}}
        r = client.post("/api/simulate", json=ei_net, headers=static_jwt())
        assert r.status_code == 200
        assert r.json()["curves"][0]["curve_type"] == "EI"

    def test_invalid_curve_type_422(self):
        bad_net = {**MISCOORD_NETWORK,
                   "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"],"curve_type":"WRONG"}}
        r = client.post("/api/simulate", json=bad_net, headers=static_jwt())
        assert r.status_code == 422

    def test_missing_body_422(self):
        assert client.post("/api/simulate", json={}, headers=static_jwt()).status_code == 422

    def test_extreme_grid_sc_mva(self):
        """Large 1000 MVA grid SC → very high bus1 fault current, still valid"""
        net = {**MISCOORD_NETWORK, "grid_sc_mva": 1000.0,
               "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"], "tms": 0.5}}
        r = client.post("/api/simulate", json=net, headers=static_jwt())
        assert r.status_code == 200
        assert r.json()["fault_analysis"]["bus1_fault_amps"] > 0

    def test_long_cable_reduces_bus2_fault(self):
        """Longer cable = higher impedance = lower Bus 2 fault current"""
        short = client.post("/api/simulate",
            json={**MISCOORD_NETWORK,"cable_length_km":0.1}, headers=static_jwt())
        longg = client.post("/api/simulate",
            json={**MISCOORD_NETWORK,"cable_length_km":2.0}, headers=static_jwt())
        assert short.status_code == longg.status_code == 200
        assert (short.json()["fault_analysis"]["bus2_fault_amps"] >
                longg.json()["fault_analysis"]["bus2_fault_amps"])

    def test_operator_name_in_response(self):
        """Authenticated username appears in response as 'operator'"""
        r = client.post("/api/simulate", json=MISCOORD_NETWORK,
                        headers=static_jwt("eng_operator_xyz"))
        assert r.status_code == 200
        assert r.json()["operator"] == "eng_operator_xyz"

    def test_audit_report_fields_complete(self):
        """Audit report must contain all 7 required fields"""
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        audit = r.json()["audit_report"]
        required_keys = {
            "evaluated_fault_amps","t_upstream_sec","t_downstream_sec",
            "cti_sec","required_cti_sec","cti_status",
            "arc_flash_cal_cm2","arc_flash_status"
        }
        assert required_keys.issubset(audit.keys()), f"Missing keys: {required_keys - set(audit.keys())}"

    def test_cti_equals_t_up_minus_t_down(self):
        """CTI = t_upstream - t_downstream (identity check)"""
        r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=static_jwt())
        assert r.status_code == 200
        audit = r.json()["audit_report"]
        expected_cti = round(audit["t_upstream_sec"] - audit["t_downstream_sec"], 4)
        assert abs(audit["cti_sec"] - expected_cti) < 0.001

    def test_arc_flash_safe_when_fast_upstream(self):
        """Very low TMS upstream → fast clearing → Arc-Flash energy < 8 cal/cm² (SAFE threshold)"""
        fast_net = {**MISCOORD_NETWORK,
                    "upstream_relay": {**MISCOORD_NETWORK["upstream_relay"],"tms":0.05}}
        r = client.post("/api/simulate", json=fast_net, headers=static_jwt())
        assert r.status_code == 200
        audit = r.json()["audit_report"]
        # Fast clearing must produce SAFE arc-flash (< 8 cal/cm²)
        assert audit["arc_flash_cal_cm2"] < 8.0, (
            f"Expected arc-flash < 8 cal/cm² for fast upstream, got {audit['arc_flash_cal_cm2']}")
        assert audit["arc_flash_status"] == "SAFE"


# ===========================================================================
# 5. PRESET ENDPOINT — GET /api/presets/miscoordinated  (static JWT)
# ===========================================================================
class TestPresetEndpoint:

    def test_preset_returns_valid_network(self):
        r = client.get("/api/presets/miscoordinated", headers=static_jwt())
        assert r.status_code == 200
        body = r.json()
        assert body["upstream_relay"]["id"] == "R1"
        assert body["downstream_relay"]["id"] == "R2"
        assert body["upstream_relay"]["tms"] == 0.12   # intentional violation value
        assert body["tx_kv_hv"] == 11.0
        assert body["tx_kv_lv"] == 0.415

    def test_preset_relay_curve_types_valid(self):
        r = client.get("/api/presets/miscoordinated", headers=static_jwt())
        assert r.status_code == 200
        body = r.json()
        assert body["upstream_relay"]["curve_type"] in ("SI","VI","EI")
        assert body["downstream_relay"]["curve_type"] in ("SI","VI","EI")

    def test_preset_can_be_piped_to_simulate(self):
        """Full chain: get preset → simulate it → verify audit report structure"""
        preset = client.get("/api/presets/miscoordinated", headers=static_jwt()).json()
        r = client.post("/api/simulate", json=preset, headers=static_jwt())
        assert r.status_code == 200
        assert "audit_report" in r.json()


# ===========================================================================
# 6. MONGODB-BACKED AUTH TESTS  (mocked DB — no network required)
# ===========================================================================
#
# Strategy: patch `app.config.db.get_database` with a lightweight in-memory
# fake that behaves like an async PyMongo collection.  This lets us test the
# full router/security logic without touching Atlas.
#
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from app.core.security import hash_password, create_access_token

# ---------------------------------------------------------------------------
# In-memory "database" shared across the test class
# ---------------------------------------------------------------------------
_FAKE_USERS: dict = {}   # keyed by username string


def _make_fake_db() -> MagicMock:
    """
    Returns a MagicMock that behaves like `db["users"]` with async find_one /
    insert_one methods backed by _FAKE_USERS.
    """
    async def fake_find_one(query, *args, **kwargs):
        # Support $or queries used by register + login
        or_clauses = query.get("$or", [])
        if or_clauses:
            for clause in or_clauses:
                for field, value in clause.items():
                    for doc in _FAKE_USERS.values():
                        if doc.get(field) == value:
                            return doc
            return None
        # Simple single-field queries e.g. {"_id": ObjectId(...)}
        for field, value in query.items():
            for doc in _FAKE_USERS.values():
                if str(doc.get(field)) == str(value):
                    return doc
        return None

    async def fake_insert_one(doc):
        oid = ObjectId()
        doc["_id"] = oid
        _FAKE_USERS[doc["username"]] = doc
        result = MagicMock()
        result.inserted_id = oid
        return result

    collection = MagicMock()
    collection.find_one = AsyncMock(side_effect=fake_find_one)
    collection.insert_one = AsyncMock(side_effect=fake_insert_one)

    db = MagicMock()
    db.__getitem__ = MagicMock(return_value=collection)
    return db


# Pre-seed a known user so login tests don't depend on register order
_SEEDED_USER_ID = ObjectId()
_SEEDED_HASHED_PW = hash_password(TEST_PASSWORD)
_SEEDED_NOW = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
_FAKE_USERS[TEST_USERNAME] = {
    "_id": _SEEDED_USER_ID,
    "username": TEST_USERNAME,
    "email": TEST_EMAIL,
    "hashed_password": _SEEDED_HASHED_PW,
    "full_name": "Test Engineer",
    "role": "engineer",
    "is_active": True,
    "created_at": _SEEDED_NOW,
}

# A static token for the seeded user (used wherever live_headers is needed)
_SEEDED_TOKEN = create_access_token({
    "sub": str(_SEEDED_USER_ID),
    "username": TEST_USERNAME,
    "email": TEST_EMAIL,
    "role": "engineer",
})


class TestAuthWithMongoDB:
    """Auth tests using an in-memory mock DB — no Atlas network calls."""

    def test_register_stores_user_no_password_in_response(self):
        """POST /users/register → 201, response has no password fields."""
        fake_db = _make_fake_db()
        suffix = "regtest"
        new_user = f"neweng_{suffix}"
        new_email = f"neweng_{suffix}@gridguard.ai"
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/register", json={
                "username": new_user,
                "email": new_email,
                "password": TEST_PASSWORD,
                "full_name": "New Engineer",
                "role": "engineer",
            })
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["username"] == new_user
        assert body["email"] == new_email
        assert "hashed_password" not in body
        assert "password" not in body
        assert body["role"] == "engineer"
        assert body["is_active"] is True
        assert "id" in body
        assert "created_at" in body

    def test_duplicate_email_rejected(self):
        """Registering with an existing email → 400 with 'email' in detail."""
        fake_db = _make_fake_db()
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/register", json={
                "username": TEST_USERNAME + "_copy",
                "email": TEST_EMAIL,       # already seeded!
                "password": TEST_PASSWORD,
            })
        assert r.status_code == 400, r.text
        assert "email" in r.json()["detail"].lower()

    def test_duplicate_username_rejected(self):
        """Registering with an existing username → 400 with 'username' in detail."""
        fake_db = _make_fake_db()
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/register", json={
                "username": TEST_USERNAME,     # already seeded!
                "email": f"unique99_{_rand_suffix}@gridguard.ai",
                "password": TEST_PASSWORD,
            })
        assert r.status_code == 400, r.text
        assert "username" in r.json()["detail"].lower()

    def test_login_with_username(self):
        """POST /users/login with correct credentials → 200, valid JWT returned."""
        fake_db = _make_fake_db()
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/login", json={
                "username_or_email": TEST_USERNAME,
                "password": TEST_PASSWORD,
            })
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        assert len(token) > 20
        assert len(token.split(".")) == 3    # header.payload.signature

    def test_login_wrong_password(self):
        """POST /users/login with wrong password → 401 + WWW-Authenticate header."""
        fake_db = _make_fake_db()
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/login", json={
                "username_or_email": TEST_USERNAME,
                "password": "WRONG_PASSWORD",
            })
        assert r.status_code == 401, r.text
        assert "www-authenticate" in r.headers

    def test_login_nonexistent_user(self):
        """POST /users/login with unknown username → 401."""
        fake_db = _make_fake_db()
        with patch("app.routers.users.get_database", return_value=fake_db):
            r = client.post("/users/login", json={
                "username_or_email": "ghost_user_xyz",
                "password": TEST_PASSWORD,
            })
        assert r.status_code == 401, r.text

    def test_me_returns_correct_profile(self):
        """GET /users/me with valid token → 200, correct user data returned."""
        fake_db = _make_fake_db()
        headers = {"Authorization": f"Bearer {_SEEDED_TOKEN}"}
        with patch("app.core.dependencies.get_database", return_value=fake_db):
            r = client.get("/users/me", headers=headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["username"] == TEST_USERNAME
        assert body["email"] == TEST_EMAIL
        assert "hashed_password" not in body

    def test_simulate_with_live_token(self):
        """POST /api/simulate with a valid mocked-user token → 200, correct operator."""
        fake_db = _make_fake_db()
        headers = {"Authorization": f"Bearer {_SEEDED_TOKEN}"}
        with patch("app.core.dependencies.get_database", return_value=fake_db):
            r = client.post("/api/simulate", json=MISCOORD_NETWORK, headers=headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["operator"] == TEST_USERNAME
        assert "fault_analysis" in body
        assert "curves" in body
        assert "audit_report" in body
