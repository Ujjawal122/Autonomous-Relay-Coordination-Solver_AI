from pydantic import BaseModel
from typing import Literal

class RelayConfig(BaseModel):
    id:str
    name:str
    location_bus:str
    ct_primary:float
    plug_setting:float
    tms:float
    curve_type:Literal['SI','VI','EI']="SI"
    
    
class RadialNetworkInput(BaseModel):
    base_mva:float=10.0
    grid_sc_mva:float=250.0             #utility grid short circuit MVA
    tx_mva:float=2.0                    #step down transformer MVA
    tx_kv_hv:float=11.0                 #primary voltage (11kv)
    tx_kv_lv:float=0.415         #secondary voltage (415v)  
    tx_z_percent:float=6.0          # transformer impedance in percent
    cable_length_km:float=0.2          #LV feeder length in km
    cable_z_ohm_per_km:float=0.15       #cable impedance in ohm per km
    upstream_relay:RelayConfig
    downstream_relay:RelayConfig