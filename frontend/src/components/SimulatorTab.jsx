import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HiOutlinePlay,
  HiOutlineRefresh,
  HiOutlineExclamation,
  HiOutlineArrowRight,
  HiOutlineArrowLeft,
  HiOutlineCheck,
} from 'react-icons/hi';
import { gridApi } from '../services/api';
import CurveChart from './CurveChart';
import AuditReportCard from './AuditReportCard';

const STEPS = [
  { id: 1, code: '01', title: 'Grid & TX', subtitle: 'Source & impedance' },
  { id: 2, code: '02', title: 'Relay R1', subtitle: 'Upstream Bus 1' },
  { id: 3, code: '03', title: 'Relay R2', subtitle: 'Downstream Bus 2' },
];

const CURVES = [
  { value: 'SI', label: 'SI', desc: 'Standard Inverse' },
  { value: 'VI', label: 'VI', desc: 'Very Inverse' },
  { value: 'EI', label: 'EI', desc: 'Extremely Inverse' },
];

export default function SimulatorTab({ network, setNetwork, onFaultStatusChange }) {
  const [step, setStep] = useState(1);

  const [simulationResult, setSimulationResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLoadPreset = async () => {
    setError('');
    setLoading(true);
    onFaultStatusChange?.('simulating');
    try {
      const preset = await gridApi.getMiscoordinatedPreset();
      setNetwork(preset);
      onFaultStatusChange?.('nominal');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load miscoordinated preset.');
      onFaultStatusChange?.('nominal');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async () => {
    setError('');
    setLoading(true);
    onFaultStatusChange?.('simulating');
    try {
      const result = await gridApi.simulate(network);
      setSimulationResult(result);
      const audit = result?.audit_report;
      const isCoordinated = audit?.coordination_status === 'COORDINATED' || audit?.cti_status === 'PASS';
      const isArcSafe = audit?.arc_flash_status === 'SAFE';
      onFaultStatusChange?.(isCoordinated && isArcSafe ? 'safe' : 'fault');
    } catch (err) {
      setError(err.response?.data?.detail || 'Simulation execution failed.');
      onFaultStatusChange?.('nominal');
    } finally {
      setLoading(false);
    }
  };

  const updateUpstream = (field, val) => {
    setNetwork((prev) => ({
      ...prev,
      upstream_relay: { ...prev.upstream_relay, [field]: val },
    }));
  };

  const updateDownstream = (field, val) => {
    setNetwork((prev) => ({
      ...prev,
      downstream_relay: { ...prev.downstream_relay, [field]: val },
    }));
  };

  return (
    <div className="space-y-8">
      {/* Open Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/10">
        <div className="space-y-2">
          <span className="inline-flex items-center px-3 py-1 rounded bg-slate-950/90 border border-white/10 text-xs font-medium text-slate-300">
            GridGuard / Physics Simulator
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Radial Network Physics Simulator
          </h2>
          <p className="text-base text-slate-300 max-w-2xl">
            Configure the substation step-by-step, then audit 3-phase fault currents, IEC 60255 curves, and IEEE 1584 arc-flash limits.
          </p>
        </div>

        <div className="flex items-center space-x-3 flex-shrink-0">
          <button
            onClick={handleLoadPreset}
            disabled={loading}
            className="px-4 py-2.5 rounded-sm bg-transparent hover:bg-white/5 text-slate-200 text-sm font-medium border border-white/25 flex items-center space-x-1.5 transition cursor-pointer"
          >
            <HiOutlineRefresh className="w-4 h-4" />
            <span>Load Hazard Preset</span>
          </button>

          <button
            onClick={handleSimulate}
            disabled={loading}
            className="px-5 py-2.5 rounded-sm bg-white hover:bg-slate-200 text-slate-950 text-sm font-semibold flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
          >
            <HiOutlinePlay className="w-4 h-4" />
            <span>{loading ? 'Calculating...' : 'Run Physics Audit'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-950/50 border border-red-500/40 text-red-200 rounded-lg text-sm flex items-center space-x-2">
          <HiOutlineExclamation className="w-5 h-5 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Col: Step-by-Step Guided Parameter Entry */}
        <div className="lg:col-span-5 bg-slate-800/40 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-6">
          {/* Interactive Stepper Header */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {STEPS.map((s) => {
                const isActive = step === s.id;
                const isDone = step > s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`relative text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                      isActive
                        ? 'border-white/40 bg-slate-950/70 text-white'
                        : isDone
                        ? 'border-emerald-500/30 bg-emerald-950/20 text-slate-200 hover:border-emerald-400/50'
                        : 'border-white/10 bg-slate-950/30 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className={isActive ? 'text-white font-bold' : isDone ? 'text-emerald-400' : 'text-slate-500'}>
                        STEP {s.code}
                      </span>
                      {isDone && <HiOutlineCheck className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-xs font-semibold mt-0.5">{s.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{s.subtitle}</div>
                    {isActive && (
                      <motion.div
                        layoutId="stepUnderline"
                        className="absolute bottom-0 inset-x-2 h-0.5 bg-white rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Progress bar */}
            <div className="h-1 w-full bg-slate-950/80 rounded-full overflow-hidden">
              <motion.div
                animate={{ width: `${(step / STEPS.length) * 100}%` }}
                transition={{ duration: 0.25 }}
                className="h-full bg-white rounded-full"
              />
            </div>
          </div>

          {/* Step Content */}
          <div className="min-h-[290px] flex flex-col justify-between">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-white">Source &amp; Transformer Impedance</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Define upstream utility MVA, step-down transformer rating, and feeder cable length.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 text-xs">
                    <div>
                      <label className="text-slate-300 block mb-1.5">Grid Short Circuit (MVA)</label>
                      <input
                        type="number"
                        value={network.grid_sc_mva}
                        onChange={(e) => setNetwork({ ...network, grid_sc_mva: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">Transformer (MVA)</label>
                      <input
                        type="number"
                        value={network.tx_mva}
                        onChange={(e) => setNetwork({ ...network, tx_mva: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">HV Voltage (kV)</label>
                      <input
                        type="number"
                        value={network.tx_kv_hv}
                        onChange={(e) => setNetwork({ ...network, tx_kv_hv: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">LV Voltage (kV)</label>
                      <input
                        type="number"
                        step="0.005"
                        value={network.tx_kv_lv}
                        onChange={(e) => setNetwork({ ...network, tx_kv_lv: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">Transformer Z (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={network.tx_z_percent}
                        onChange={(e) => setNetwork({ ...network, tx_z_percent: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">Cable Length (km)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={network.cable_length_km}
                        onChange={(e) => setNetwork({ ...network, cable_length_km: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-white">R1: Main Incomer Relay (Bus 1)</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Upstream backup protection at LV transformer bus.</p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-200 bg-white/10 px-2 py-0.5 rounded">
                      Upstream
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 text-xs">
                    <div>
                      <label className="text-slate-300 block mb-1.5">CT Primary (A)</label>
                      <input
                        type="number"
                        value={network.upstream_relay.ct_primary}
                        onChange={(e) => updateUpstream('ct_primary', parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">Plug Setting (PS)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={network.upstream_relay.plug_setting}
                        onChange={(e) => updateUpstream('plug_setting', parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Interactive TMS Slider + Number */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="text-slate-300">Time Multiplier Setting (TMS)</label>
                      <span className="font-value text-base font-bold text-white">
                        {network.upstream_relay.tms.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="1.0"
                      step="0.01"
                      value={network.upstream_relay.tms}
                      onChange={(e) => updateUpstream('tms', parseFloat(e.target.value))}
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  {/* Curve Type Pill Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-300 block">IEC 60255 Curve Standard</label>
                    <div className="grid grid-cols-3 gap-2">
                      {CURVES.map((c) => {
                        const selected = network.upstream_relay.curve_type === c.value;
                        return (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => updateUpstream('curve_type', c.value)}
                            className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                              selected
                                ? 'bg-white text-slate-950 border-white font-semibold'
                                : 'bg-slate-950/50 text-slate-300 border-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="text-xs font-mono font-bold">{c.label}</div>
                            <div className={`text-[10px] ${selected ? 'text-slate-700' : 'text-slate-400'}`}>
                              {c.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-emerald-400">R2: Feeder Outgoing Relay (Bus 2)</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Primary feeder protection — should trip first.</p>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                      Downstream
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 text-xs">
                    <div>
                      <label className="text-slate-300 block mb-1.5">CT Primary (A)</label>
                      <input
                        type="number"
                        value={network.downstream_relay.ct_primary}
                        onChange={(e) => updateDownstream('ct_primary', parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 block mb-1.5">Plug Setting (PS)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={network.downstream_relay.plug_setting}
                        onChange={(e) => updateDownstream('plug_setting', parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-950/60 border border-white/15 rounded-lg p-2.5 text-base text-white font-value font-semibold focus:border-white/50 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Interactive TMS Slider + Number */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="text-slate-300">Time Multiplier Setting (TMS)</label>
                      <span className="font-value text-base font-bold text-emerald-400">
                        {network.downstream_relay.tms.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="1.0"
                      step="0.01"
                      value={network.downstream_relay.tms}
                      onChange={(e) => updateDownstream('tms', parseFloat(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  {/* Curve Type Pill Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-300 block">IEC 60255 Curve Standard</label>
                    <div className="grid grid-cols-3 gap-2">
                      {CURVES.map((c) => {
                        const selected = network.downstream_relay.curve_type === c.value;
                        return (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => updateDownstream('curve_type', c.value)}
                            className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                              selected
                                ? 'bg-emerald-400 text-slate-950 border-emerald-400 font-semibold'
                                : 'bg-slate-950/50 text-slate-300 border-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="text-xs font-mono font-bold">{c.label}</div>
                            <div className={`text-[10px] ${selected ? 'text-slate-800' : 'text-slate-400'}`}>
                              {c.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Step Navigation Footer */}
            <div className="pt-5 mt-5 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1}
                className="px-3.5 py-2 rounded-sm border border-white/20 text-xs font-medium text-slate-200 hover:bg-white/5 disabled:opacity-30 flex items-center space-x-1.5 transition cursor-pointer"
              >
                <HiOutlineArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(3, s + 1))}
                  className="px-4 py-2 rounded-sm bg-white hover:bg-slate-200 text-slate-950 text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <span>Next Step</span>
                  <HiOutlineArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSimulate}
                  disabled={loading}
                  className="px-4 py-2 rounded-sm bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-semibold flex items-center space-x-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  <HiOutlinePlay className="w-3.5 h-3.5" />
                  <span>{loading ? 'Auditing...' : 'Run Physics Audit'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Compact Telemetry Summary Strip */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span>{network.grid_sc_mva} MVA &bull; {network.tx_mva} MVA TX</span>
            <span>R1 TMS {network.upstream_relay.tms.toFixed(2)} ({network.upstream_relay.curve_type})</span>
            <span className="text-emerald-400">R2 TMS {network.downstream_relay.tms.toFixed(2)} ({network.downstream_relay.curve_type})</span>
          </div>
        </div>

        {/* Right Col: TCC Curves & Audit Card */}
        <div className="lg:col-span-7 space-y-6">
          <CurveChart
            curves={simulationResult?.curves}
            faultAnalysis={simulationResult?.fault_analysis}
          />
          <AuditReportCard
            auditReport={simulationResult?.audit_report}
            faultAnalysis={simulationResult?.fault_analysis}
          />
        </div>
      </div>
    </div>
  );
}
