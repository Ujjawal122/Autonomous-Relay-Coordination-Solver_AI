import {
  HiOutlineShieldCheck,
  HiOutlineFire,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
} from 'react-icons/hi';

export default function AuditReportCard({ auditReport, faultAnalysis }) {
  if (!auditReport) {
    return (
      <div className="bg-slate-800/30 backdrop-blur-md border border-white/10 rounded-xl p-6 flex flex-col items-center justify-center text-center">
        <HiOutlineShieldCheck className="w-7 h-7 text-slate-400 mb-2" />
        <h3 className="text-sm font-semibold text-slate-200">Awaiting Physics Audit</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-xs">
          Execute a simulation or auto-coordination run to inspect IEEE 1584 Arc Flash and IEC 60255 CTI metrics.
        </p>
      </div>
    );
  }

  // Support exact backend keys (audit_coordination) and any legacy aliases
  const cti_status = auditReport.cti_status;
  const cti_seconds = auditReport.cti_sec ?? auditReport.cti_seconds;
  const required_cti = auditReport.required_cti_sec ?? 0.3;
  const arc_flash_status = auditReport.arc_flash_status;
  const arc_flash_cal_cm2 = auditReport.arc_flash_cal_cm2;
  const upstream_trip_time_s = auditReport.t_upstream_sec ?? auditReport.upstream_trip_time_s;
  const downstream_trip_time_s = auditReport.t_downstream_sec ?? auditReport.downstream_trip_time_s;

  const isCoordinated = cti_status === 'PASS';
  const isArcSafe = arc_flash_status === 'SAFE';
  const overallSafe = isCoordinated && isArcSafe;

  const bus1Amps = faultAnalysis?.bus1_fault_amps ?? faultAnalysis?.bus_1_fault_current_a;
  const bus2Amps = faultAnalysis?.bus2_fault_amps ?? faultAnalysis?.bus_2_fault_current_a;

  return (
    <div className="bg-slate-800/40 backdrop-blur-md border border-white/15 rounded-xl p-6 shadow-xl space-y-6">
      {/* Verdict Banner */}
      <div
        className={`p-4 rounded-lg border flex items-center justify-between gap-3 ${
          overallSafe
            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            : 'bg-red-950/40 border-red-500/40 text-red-200'
        }`}
      >
        <div className="flex items-center space-x-3">
          {overallSafe ? (
            <HiOutlineCheckCircle className="w-6 h-6 text-emerald-400 flex-shrink-0" />
          ) : (
            <HiOutlineXCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
          )}
          <div>
            <h4 className="font-semibold text-sm">
              {overallSafe ? 'IEC 60255 & IEEE 1584 Compliant' : 'Coordination / Arc-Flash Violation'}
            </h4>
            <p className="text-xs opacity-80">
              {overallSafe
                ? 'Relays trip selectively with safe clearing times within IEEE 1584 PPE Cat 2 limits.'
                : 'Upstream relay trips too close to downstream or arc-flash energy exceeds 8.0 cal/cm².'}
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 text-[11px] font-value font-semibold rounded border flex-shrink-0 ${
            overallSafe
              ? 'bg-emerald-900/50 border-emerald-500/40 text-emerald-200'
              : 'bg-red-900/50 border-red-500/40 text-red-200'
          }`}
        >
          {overallSafe ? 'SAFE' : 'VIOLATION'}
        </span>
      </div>

      {/* Unboxed Hairline-Separated Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
        <div className="pb-4 sm:pb-0 sm:pr-6 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300 flex items-center space-x-1.5">
              <HiOutlineClock className="w-4 h-4 text-slate-400" />
              <span>CTI Margin</span>
            </span>
            <span
              className={`text-[10px] font-value px-2 py-0.5 rounded font-semibold ${
                isCoordinated
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-red-500/20 text-red-300'
              }`}
            >
              {cti_status}
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-value text-white">
              {cti_seconds !== undefined ? `${Number(cti_seconds).toFixed(3)}s` : 'N/A'}
            </span>
            <span className="text-xs text-slate-400 font-value">(Req: &ge; {required_cti.toFixed(2)}s)</span>
          </div>
          <div className="text-xs text-slate-400 flex justify-between font-value">
            <span>R1: <strong className="text-white">{upstream_trip_time_s?.toFixed(3)}s</strong></span>
            <span>R2: <strong className="text-emerald-400">{downstream_trip_time_s?.toFixed(3)}s</strong></span>
          </div>
        </div>

        <div className="pt-4 sm:pt-0 sm:pl-6 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300 flex items-center space-x-1.5">
              <HiOutlineFire className="w-4 h-4 text-slate-400" />
              <span>Incident Energy</span>
            </span>
            <span
              className={`text-[10px] font-value px-2 py-0.5 rounded font-semibold ${
                isArcSafe
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-red-500/20 text-red-300'
              }`}
            >
              {isArcSafe ? 'SAFE' : 'HAZARD'}
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-value text-white">
              {arc_flash_cal_cm2 !== undefined ? `${Number(arc_flash_cal_cm2).toFixed(2)}` : 'N/A'}
            </span>
            <span className="text-xs text-slate-400 font-value">cal/cm² (&lt; 8.0)</span>
          </div>
          <div className="text-xs text-slate-400 flex justify-between font-value">
            <span>Status: <strong className="text-white">{arc_flash_status}</strong></span>
            <span>Clear: <strong className="text-white">{upstream_trip_time_s?.toFixed(3)}s</strong></span>
          </div>
        </div>
      </div>

      {/* Symmetrical Fault Currents */}
      {faultAnalysis && (
        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-slate-400 block text-[11px]">Bus 1 Fault Current (TX LV)</span>
            <span className="text-white font-semibold text-base font-value">
              {bus1Amps?.toLocaleString()} A
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Bus 2 Fault Current (Feeder)</span>
            <span className="text-emerald-400 font-semibold text-base font-value">
              {bus2Amps?.toLocaleString()} A
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
