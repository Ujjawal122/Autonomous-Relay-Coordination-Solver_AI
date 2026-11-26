import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import SimulatorTab from './components/SimulatorTab';
import AiCoordinatorTab from './components/AiCoordinatorTab';
import PowerGridBackground from './components/PowerGridBackground';
import { AuthProvider, useAuth } from './context/AuthContext';

const INITIAL_NETWORK = {
  base_mva: 10.0,
  grid_sc_mva: 250.0,
  tx_mva: 2.0,
  tx_kv_hv: 11.0,
  tx_kv_lv: 0.415,
  tx_z_percent: 6.0,
  cable_length_km: 0.2,
  cable_z_ohm_per_km: 0.15,
  upstream_relay: {
    id: 'R1',
    name: 'Main Incomer Relay',
    location_bus: 'Bus 1',
    ct_primary: 3000.0,
    plug_setting: 1.0,
    tms: 0.12,
    curve_type: 'SI',
  },
  downstream_relay: {
    id: 'R2',
    name: 'Feeder Outgoing Relay',
    location_bus: 'Bus 2',
    ct_primary: 600.0,
    plug_setting: 1.0,
    tms: 0.15,
    curve_type: 'SI',
  },
};

function Dashboard() {
  const [activeTab, setActiveTab] = useState('simulator');
  const [faultStatus, setFaultStatus] = useState('nominal'); // 'nominal' | 'simulating' | 'fault' | 'safe'
  const [network, setNetwork] = useState(INITIAL_NETWORK);
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 bg-dot-matrix flex flex-col items-center justify-center text-slate-300 font-mono text-xs space-y-3">
        <div className="w-7 h-7 rounded-full border-2 border-white border-t-transparent animate-spin" />
        <span>Loading GridGuard...</span>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return (
    <div className="min-h-screen bg-slate-900 bg-dot-matrix text-slate-100 flex flex-col font-sans selection:bg-white selection:text-slate-950 relative">
      {/* Fault-reactive moving power system icons in background */}
      <PowerGridBackground faultStatus={faultStatus} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10">
          <AnimatePresence mode="wait">
            {activeTab === 'simulator' ? (
              <motion.div
                key="simulator"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <SimulatorTab
                  network={network}
                  setNetwork={setNetwork}
                  onFaultStatusChange={setFaultStatus}
                />
              </motion.div>
            ) : (
              <motion.div
                key="ai-coordination"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <AiCoordinatorTab
                  network={network}
                  setNetwork={setNetwork}
                  onFaultStatusChange={setFaultStatus}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="border-t border-white/10 bg-slate-950/70 py-4 text-xs text-slate-400">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  faultStatus === 'fault'
                    ? 'bg-red-400 animate-ping'
                    : faultStatus === 'simulating'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400'
                }`}
              />
              <span>
                GridGuard Protection Engine &bull; Operator: {user.username} &bull; State:{' '}
                <strong className="uppercase text-slate-200">{faultStatus}</strong>
              </span>
            </div>
            <div>IEC 60255-151 &bull; IEEE 1584 Arc-Flash Compliance</div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Dashboard />
    </AuthProvider>
  );
}
