from app.models.network import RelayConfig
from app.physics.relay_curves import compute_trip_time, generate_tcc_points, audit_coordination

def test_compute_trip_time():
    relay = RelayConfig(
        id="R1",
        name="Test Relay",
        location_bus="Bus 1",
        ct_primary=1000.0,
        plug_setting=1.0,
        tms=0.1,
        curve_type="SI"
    )
    # Below pickup threshold (psm <= 1.05) -> should not trip
    assert compute_trip_time(relay, 1000.0) == 999.0
    assert compute_trip_time(relay, 1050.0) == 999.0

    # Above pickup threshold -> should trip in reasonable time (< 10s)
    trip_time = compute_trip_time(relay, 5000.0)
    assert 0.1 < trip_time < 5.0

def test_generate_tcc_points():
    relay = RelayConfig(
        id="R2",
        name="Feeder Relay",
        location_bus="Bus 2",
        ct_primary=600.0,
        plug_setting=1.0,
        tms=0.15,
        curve_type="SI"
    )
    tcc = generate_tcc_points(relay)
    assert tcc["relay_id"] == "R2"
    assert len(tcc["currents"]) == 80
    assert len(tcc["times"]) == 80
    # Higher fault currents should result in shorter operating times
    assert tcc["times"][-1] < tcc["times"][0]

def test_audit_coordination():
    r_up = RelayConfig(
        id="R1",
        name="Upstream",
        location_bus="Bus 1",
        ct_primary=3000.0,
        plug_setting=1.0,
        tms=0.3,
        curve_type="SI"
    )
    r_down = RelayConfig(
        id="R2",
        name="Downstream",
        location_bus="Bus 2",
        ct_primary=600.0,
        plug_setting=1.0,
        tms=0.1,
        curve_type="SI"
    )
    audit = audit_coordination(r_up, r_down, fault_amps=6000.0)
    assert audit["cti_status"] == "PASS"
    assert audit["cti_sec"] >= 0.30
