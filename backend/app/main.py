import sys
from pathlib import Path
from contextlib import asynccontextmanager
from dotenv import load_dotenv

# Ensure 'backend' directory is in sys.path so 'app' imports work regardless of working directory
backend_dir = str(Path(__file__).resolve().parent.parent)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Ensure environment variables are loaded
_env_path = Path(__file__).resolve().parent.parent / ".env"
if _env_path.is_file():
    load_dotenv(dotenv_path=_env_path)
load_dotenv()

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.config.db import connect_to_mongo, close_mongo_connection
from app.models.network import RadialNetworkInput, RelayConfig
from app.models.user import UserResponse
from app.core.dependencies import get_current_user
from app.physics.fault_solver import calculate_fault_currents
from app.physics.relay_curves import generate_tcc_points, audit_coordination
from app.agent.coordinator import run_auto_coordination_agent
from app.routers import users


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handles startup and shutdown events for the application."""
    await connect_to_mongo()
    yield
    await close_mongo_connection()


app = FastAPI(
    title="GridGuard AI - Power System Protection Engine",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS so your React frontend (port 5173) can talk to FastAPI (port 8000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Authentication & Users Router
app.include_router(users.router, prefix="/users", tags=["Users"])


@app.get("/")
def health_check():
    """Public health-check endpoint."""
    return {"status": "online", "engine": "GridGuard Physics Core v1.0"}


@app.get("/api/presets/miscoordinated", response_model=RadialNetworkInput)
def get_miscoordinated_preset(current_user: UserResponse = Depends(get_current_user)):
    """Returns a realistic 11kV/415V industrial feeder with a CTI violation (requires authentication)."""
    return RadialNetworkInput(
        base_mva=10.0,
        grid_sc_mva=250.0,
        tx_mva=2.0,
        tx_kv_hv=11.0,
        tx_kv_lv=0.415,
        tx_z_percent=6.0,
        cable_length_km=0.2,
        cable_z_ohm_per_km=0.15,
        upstream_relay=RelayConfig(
            id="R1",
            name="Main Incomer Relay (51)",
            location_bus="Bus 1 (LV Main)",
            ct_primary=3000.0,
            plug_setting=1.0,
            tms=0.12,           # Set intentionally too low -> causes CTI violation!
            curve_type="SI"
        ),
        downstream_relay=RelayConfig(
            id="R2",
            name="Feeder Motor Relay (51)",
            location_bus="Bus 2 (Load)",
            ct_primary=600.0,
            plug_setting=1.0,
            tms=0.15,
            curve_type="SI"
        )
    )


@app.post("/api/simulate")
def simulate_network(
    network: RadialNetworkInput,
    current_user: UserResponse = Depends(get_current_user),
):
    """Simulates fault currents and relay coordination audit (requires authentication)."""
    faults = calculate_fault_currents(network)
    bus2_fault = faults["bus2_fault_amps"]

    r1_curve = generate_tcc_points(network.upstream_relay)
    r2_curve = generate_tcc_points(network.downstream_relay)
    audit = audit_coordination(network.upstream_relay, network.downstream_relay, bus2_fault)

    return {
        "fault_analysis": faults,
        "curves": [r1_curve, r2_curve],
        "audit_report": audit,
        "operator": current_user.username,
    }


@app.post("/api/auto-coordinate")
def auto_coordinate(
    network: RadialNetworkInput,
    current_user: UserResponse = Depends(get_current_user),
):
    """Executes the AI auto-coordination agent to optimize protection settings (requires authentication)."""
    try:
        result = run_auto_coordination_agent(network)
        result["operator"] = current_user.username
        return result
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Auto-coordination service failed: {str(e)}"
        )
