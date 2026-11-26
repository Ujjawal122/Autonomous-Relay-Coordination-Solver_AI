import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';

/**
 * Parses `agent_steps` strings emitted by backend coordinator.py:
 * "Adjusted R1 -> Curve: SI, TMS: 0.35, PS: 1.0 | Result: CTI = 0.42s (PASS), Arc-Flash = 5.1 cal/cm² (SAFE)"
 */
function parseAgentSteps(steps = []) {
  return steps
    .map((line, index) => {
      const tmsMatch = line.match(/TMS:\s*([\d.]+)/i);
      const ctiMatch = line.match(/CTI\s*=\s*([-\d.]+)s/i);
      const arcMatch = line.match(/Arc-Flash\s*=\s*([\d.]+)\s*cal/i);
      return {
        step: `Iter ${index + 1}`,
        tms: tmsMatch ? Number(tmsMatch[1]) : null,
        cti: ctiMatch ? Number(ctiMatch[1]) : null,
        arcFlash: arcMatch ? Number(arcMatch[1]) : null,
      };
    })
    .filter((d) => d.cti !== null || d.arcFlash !== null);
}

export default function AiCoordinationCharts({ aiResult }) {
  if (!aiResult) return null;

  const audit = aiResult.final_audit_report || aiResult.audit_report;
  const parsedSteps = parseAgentSteps(aiResult.agent_steps || []);

  // Chart 1 data: Relay Trip Times & Achieved CTI from AI-optimized network
  const timingData = audit
    ? [
        {
          name: 'R2 Downstream',
          seconds: Number((audit.t_downstream_sec ?? 0).toFixed(3)),
          color: '#34d399',
        },
        {
          name: 'R1 Upstream',
          seconds: Number((audit.t_upstream_sec ?? 0).toFixed(3)),
          color: '#ffffff',
        },
        {
          name: 'CTI Margin',
          seconds: Number((audit.cti_sec ?? 0).toFixed(3)),
          color: audit.cti_status === 'PASS' ? '#38bdf8' : '#f87171',
        },
      ]
    : [];

  // Fallback for Chart 2 if AI solved in 0 adjustments: show final verified point
  const trajectoryData =
    parsedSteps.length > 0
      ? parsedSteps
      : audit
      ? [
          {
            step: 'Verified',
            cti: Number((audit.cti_sec ?? 0).toFixed(3)),
            arcFlash: Number((audit.arc_flash_cal_cm2 ?? 0).toFixed(2)),
          },
        ]
      : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Graph 1: AI-Optimized Relay Trip Timing & CTI Margin */}
      <div className="bg-slate-800/40 backdrop-blur-md p-5 rounded-xl border border-white/15 shadow-lg">
        <div className="pb-3 mb-3 border-b border-white/10 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-white">
              AI Trip Timing &amp; CTI Margin
            </h4>
            <p className="text-xs text-slate-400">
              Verified clearing times at {audit?.evaluated_fault_amps?.toLocaleString() || '—'} A
            </p>
          </div>
          <span className="text-xs font-value text-emerald-400">
            Req CTI &ge; {audit?.required_cti_sec ?? 0.3}s
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={timingData} margin={{ top: 14, right: 20, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                label={{ value: 'Seconds (s)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: 'rgba(255,255,255,0.15)',
                  borderRadius: '0.5rem',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                formatter={(value) => [`${value} s`, 'Time']}
              />
              <ReferenceLine
                y={audit?.required_cti_sec ?? 0.3}
                stroke="#34d399"
                strokeDasharray="4 4"
                label={{ value: 'Min CTI (0.30s)', fill: '#34d399', fontSize: 10, position: 'right' }}
              />
              <Bar dataKey="seconds" radius={[6, 6, 0, 0]} maxBarSize={54}>
                {timingData.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Graph 2: AI Agent Iteration Convergence (CTI vs Arc-Flash) */}
      <div className="bg-slate-800/40 backdrop-blur-md p-5 rounded-xl border border-white/15 shadow-lg">
        <div className="pb-3 mb-3 border-b border-white/10 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-white">
              AI Convergence Trajectory
            </h4>
            <p className="text-xs text-slate-400">
              CTI (s) &amp; Arc-Flash (cal/cm²) across solver iterations
            </p>
          </div>
          <span className="text-xs font-value text-slate-300">
            {trajectoryData.length} step{trajectoryData.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trajectoryData} margin={{ top: 14, right: 20, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="step" stroke="#94a3b8" fontSize={11} />
              <YAxis
                yAxisId="left"
                stroke="#34d399"
                fontSize={11}
                label={{ value: 'CTI (s)', angle: -90, position: 'insideLeft', fill: '#34d399', fontSize: 11 }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#fbbf24"
                fontSize={11}
                label={{ value: 'cal/cm²', angle: 90, position: 'insideRight', fill: '#fbbf24', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: 'rgba(255,255,255,0.15)',
                  borderRadius: '0.5rem',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine yAxisId="left" y={0.3} stroke="#34d399" strokeDasharray="3 3" />
              <ReferenceLine yAxisId="right" y={8.0} stroke="#f87171" strokeDasharray="3 3" />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="cti"
                name="CTI (s)"
                stroke="#34d399"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="arcFlash"
                name="Arc-Flash (cal/cm²)"
                stroke="#fbbf24"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
