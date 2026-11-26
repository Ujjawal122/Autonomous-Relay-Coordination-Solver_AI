import numpy as np
from app.models.network import RelayConfig

# Standard IEC 60255-151 IDMT Curve Constants
IEC_CONSTANTS = {
    "SI": {"alpha": 0.02, "beta": 0.14},  # Standard Inverse
    "VI": {"alpha": 1.0,  "beta": 13.5},  # Very Inverse
    "EI": {"alpha": 2.0,  "beta": 80.0},  # Extremely Inverse
}

def compute_trip_time(relay: RelayConfig, fault_current: float) -> float:
    """Calculates operating time (in seconds) for a given fault current."""
    ip = relay.ct_primary * relay.plug_setting  # Pickup Current (Amps)
    if ip <= 0:
        return 999.0

    psm = fault_current / ip                    # Plug Setting Multiplier

    if psm <= 1.05:
        return 999.0  # Fault current below pickup threshold; relay does not trip

    curve_key = str(relay.curve_type).upper()
    const = IEC_CONSTANTS.get(curve_key, IEC_CONSTANTS["SI"])
    t = relay.tms * (const["beta"] / ((psm ** const["alpha"]) - 1.0))
    return round(float(t), 4)

def generate_tcc_points(relay: RelayConfig, max_current: float = 50000.0) -> dict:
    """Generates logarithmically spaced (Current, Time) points for Log-Log TCC plotting."""
    ip = relay.ct_primary * relay.plug_setting
    start_current = max(10.0, ip * 1.1)
    end_current = max(start_current * 5.0, max_current)

    currents = np.logspace(np.log10(start_current), np.log10(end_current), 80)
    times = [compute_trip_time(relay, float(i)) for i in currents]

    return {
        "relay_id": relay.id,
        "name": relay.name,
        "pickup_amps": round(ip, 2),
        "tms": relay.tms,
        "curve_type": relay.curve_type,
        "currents": [round(float(i), 1) for i in currents],
        "times": times,
    }

def audit_coordination(
    r_up: RelayConfig,
    r_down: RelayConfig,
    fault_amps: float,
    min_cti: float = 0.30
) -> dict:
    """Checks Coordination Time Interval (CTI) and estimates Arc-Flash Incident Energy."""
    t_up = compute_trip_time(r_up, fault_amps)
    t_down = compute_trip_time(r_down, fault_amps)
    cti = round(t_up - t_down, 4)

    relays_tripped = (t_up < 900.0) and (t_down < 900.0)
    cti_passed = relays_tripped and (cti >= min_cti)

    # Simplified IEEE 1584 Arc-Flash Incident Energy approximation (cal/cm^2)
    # Proportional to fault current (kA) and clearing time (sec)
    if t_up < 900.0:
        arc_energy_cal = round(1.5 * (fault_amps / 1000.0) * t_up, 2)
        arc_status = "SAFE" if arc_energy_cal <= 8.0 else "HAZARD (>8 cal/cm²)"
    else:
        arc_energy_cal = 999.0
        arc_status = "HAZARD (No Upstream Trip)"

    return {
        "evaluated_fault_amps": fault_amps,
        "t_upstream_sec": t_up,
        "t_downstream_sec": t_down,
        "cti_sec": cti,
        "required_cti_sec": min_cti,
        "cti_status": "PASS" if cti_passed else "VIOLATION",
        "arc_flash_cal_cm2": arc_energy_cal,
        "arc_flash_status": arc_status,
    }
