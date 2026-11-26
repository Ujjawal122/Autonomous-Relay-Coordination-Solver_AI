from app.models.network import RadialNetworkInput, RelayConfig
from app.physics.fault_solver import calculate_fault_currents

def test_radial_fault_calculation():
    dummy_relay = RelayConfig(
        id="R1", name="Main Incomer", location_bus="Bus 1",
        ct_primary=3000, plug_setting=1.0, tms=0.2, curve_type="SI"
    )
    network = RadialNetworkInput(
        upstream_relay=dummy_relay,
        downstream_relay=dummy_relay
    )
    result = calculate_fault_currents(network)
    print("\nFault Calculation Output:", result)

    # At 11kV/415V, 2 MVA, 6% Z, Bus 1 fault should be ~40.9 kA
    assert 40000 < result["bus1_fault_amps"] < 42000
    assert result["bus2_fault_amps"] < result["bus1_fault_amps"]
