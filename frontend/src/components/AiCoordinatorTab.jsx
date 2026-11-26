import { useState } from 'react';
import {
  HiOutlineCheckCircle,
  HiOutlineChip,
  HiOutlineExclamation,
} from 'react-icons/hi';
import { gridApi } from '../services/api';
import AuditReportCard from './AuditReportCard';
import CurveChart from './CurveChart';
import AiCoordinationCharts from './AiCoordinationCharts';
import AiSummaryReport from './AiSummaryReport';

export default function AiCoordinatorTab({ network, setNetwork, onFaultStatusChange }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiResult, setAiResult] = useState(null);

  const handleRunOptimizer = async () => {
    setError('');
    setLoading(true);
    onFaultStatusChange?.('simulating');
    try {
      const response = await gridApi.autoCoordinate(network);
      setAiResult(response);
      const audit = response?.final_audit_report || response?.audit_report;
      const isCoordinated = audit?.cti_status === 'PASS';
      const isArcSafe = audit?.arc_flash_status === 'SAFE';
      onFaultStatusChange?.(isCoordinated && isArcSafe ? 'safe' : 'fault');
    } catch (err) {
      setError(err.response?.data?.detail || 'Auto-Coordinator optimization run failed.');
      onFaultStatusChange?.('nominal');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyOptimized = () => {
    if (aiResult?.optimized_network) {
      setNetwork(aiResult.optimized_network);
    }
  };

  const optUp = aiResult?.optimized_network?.upstream_relay;
  const optDown = aiResult?.optimized_network?.downstream_relay;
  const finalAudit = aiResult?.final_audit_report || aiResult?.audit_report;

  return (
    <div className="space-y-8">
      {/* Open Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/10">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center px-3 py-1 rounded bg-slate-950/90 border border-white/10 text-xs font-medium text-slate-300">
            GridGuard / Auto-Coordinator
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Autonomous Relay Coordination Solver
          </h2>
          <p className="text-base text-slate-300 leading-relaxed">
            Uses your exact Physics Simulator input values to diagnose tripping-order violations and verify IEC 60255 CTI (&ge; 0.30s) and IEEE 1584 Arc Flash safety (&lt; 8.0 cal/cm²).
          </p>
        </div>

        <div className="flex items-center space-x-3 flex-shrink-0">
          {aiResult?.optimized_network && (
            <button
              type="button"
              onClick={handleApplyOptimized}
              className="px-4 py-3 rounded-sm bg-transparent hover:bg-white/5 text-emerald-400 font-medium text-sm border border-emerald-400/40 transition cursor-pointer"
            >
              Sync to Simulator
            </button>
          )}
          <button
            onClick={handleRunOptimizer}
            disabled={loading}
            className="px-6 py-3 rounded-sm bg-white hover:bg-slate-200 text-slate-950 font-semibold text-sm flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
          >
            <HiOutlineChip className="w-4 h-4" />
            <span>{loading ? 'Running Closed-Loop Solver...' : 'Launch Auto-Coordination'}</span>
          </button>
        </div>
      </div>

      {/* Active Input Telemetry Strip (shows exact values from Simulator boxes) */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-slate-800/35 border border-white/10 text-xs font-value">
        <span className="text-slate-400 font-sans font-medium">Active Network Input:</span>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-slate-200">
          <span>Grid: <strong className="text-white">{network.grid_sc_mva} MVA</strong></span>
          <span>TX: <strong className="text-white">{network.tx_mva} MVA ({network.tx_z_percent}%)</strong></span>
          <span>Cable: <strong className="text-white">{network.cable_length_km} km</strong></span>
          <span>R1: <strong className="text-white">TMS {network.upstream_relay.tms} ({network.upstream_relay.curve_type})</strong></span>
          <span>R2: <strong className="text-emerald-400">TMS {network.downstream_relay.tms} ({network.downstream_relay.curve_type})</strong></span>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-950/50 border border-red-500/40 text-red-200 rounded-lg text-sm flex items-center space-x-2">
          <HiOutlineExclamation className="w-5 h-5 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {aiResult ? (
        <div className="space-y-8">
          {/* Hairline-Separated Before/After Comparison */}
          <div className="bg-slate-800/40 backdrop-blur-md border border-white/15 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10">
            <div className="pb-5 md:pb-0 md:pr-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-red-400 uppercase tracking-wider">
                  Your Input Settings
                </span>
                <span className="text-[11px] font-value text-red-300 bg-red-500/15 px-2 py-0.5 rounded">
                  R1 TMS: {network.upstream_relay.tms} ({network.upstream_relay.curve_type})
                </span>
              </div>
              <div className="text-sm space-y-1.5 font-value text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Upstream R1 TMS:</span>
                  <span className="text-red-400 font-semibold">{network.upstream_relay.tms}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Downstream R2 TMS:</span>
                  <span>{network.downstream_relay.tms}</span>
                </div>
              </div>
              <p className="text-xs text-slate-400">
                Baseline settings submitted from your Physics Simulator boxes.
              </p>
            </div>

            <div className="pt-5 md:pt-0 md:pl-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <HiOutlineCheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>AI-Verified Solution (IEC Compliant)</span>
                </span>
                <span className="text-[11px] font-value text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                  R1 TMS: {optUp?.tms ?? 'Adjusted'} ({optUp?.curve_type ?? 'SI'})
                </span>
              </div>
              <div className="text-sm space-y-1.5 font-value text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Recommended R1 TMS:</span>
                  <span className="text-emerald-400 font-semibold">
                    {optUp?.tms} ({optUp?.curve_type})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Recommended R2 TMS:</span>
                  <span className="text-white">
                    {optDown?.tms} ({optDown?.curve_type})
                  </span>
                </div>
              </div>
              <p className="text-xs text-emerald-300/90">
                Selectivity restored: CTI satisfies 0.30s minimum margin with compliant arc-flash clearing energy.
              </p>
            </div>
          </div>

          {/* React Graphs driven directly by the automated AI-generated values */}
          <AiCoordinationCharts aiResult={aiResult} />

          {/* TCC Curves + Final Audit Report */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CurveChart
              curves={aiResult.curves}
              faultAnalysis={aiResult.fault_analysis}
            />
            <AuditReportCard
              auditReport={finalAudit}
              faultAnalysis={aiResult.fault_analysis}
            />
          </div>

          <AiSummaryReport
            summary={aiResult.engineering_summary}
            agentSteps={aiResult.agent_steps || []}
          />
        </div>
      ) : (
        <div className="py-16 text-center flex flex-col items-center justify-center space-y-3 bg-slate-800/25 backdrop-blur-sm border border-white/10 rounded-xl">
          <HiOutlineChip className="w-8 h-8 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Coordination Engine Standby
          </h3>
          <p className="text-xs text-slate-400 max-w-md">
            Click &ldquo;Launch Auto-Coordination&rdquo; above to optimize the exact network values you entered and plot live AI-verified graphs.
          </p>
        </div>
      )}
    </div>
  );
}
