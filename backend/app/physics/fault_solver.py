import math
from app.models.network import RadialNetworkInput

def calculate_fault_currents(net: RadialNetworkInput) -> dict:
    """
    Computes 3-phase symmetrical fault current at Bus 1 (Transformer LV Main Bus)
    and Bus 2 (End of Feeder Cable) using the Per-Unit system.
    """
    s_base = net.base_mva

    # 1. Source impedance in p.u.
    z_grid_pu = s_base / net.grid_sc_mva

    # 2. Transformer impedance in p.u.
    z_tx_pu = (net.tx_z_percent / 100.0) * (s_base / net.tx_mva)

    # 3. Base impedance & Base current on LV side (415 V)
    z_base_lv = (net.tx_kv_lv ** 2) / s_base
    i_base_lv = (s_base * 1000.0) / (math.sqrt(3) * net.tx_kv_lv)

    # 4. Cable impedance in p.u.
    z_cable_ohm = net.cable_length_km * net.cable_z_ohm_per_km
    z_cable_pu = z_cable_ohm / z_base_lv

    # Fault at Bus 1 (Transformer LV terminals)
    z_total_bus1 = z_grid_pu + z_tx_pu
    i_sc_bus1 = i_base_lv / z_total_bus1

    # Fault at Bus 2 (Load end of feeder cable)
    z_total_bus2 = z_total_bus1 + z_cable_pu
    i_sc_bus2 = i_base_lv / z_total_bus2

    return {
        "i_base_lv_amps": round(i_base_lv, 2),
        "bus1_fault_amps": round(i_sc_bus1, 2),
        "bus2_fault_amps": round(i_sc_bus2, 2),
    }
