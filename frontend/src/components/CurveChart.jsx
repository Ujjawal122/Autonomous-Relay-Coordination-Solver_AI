import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

/**
 * Plots IEC 60255 TCC curves from backend `curves`:
 * Array of [r1_curve, r2_curve], where each has { relay_id, name, currents: number[], times: number[] }
 */
export default function CurveChart({ curves, faultAnalysis }) {
  const hasArrayCurves = Array.isArray(curves) && curves.length >= 2;
  const r1 = hasArrayCurves ? curves[0] : null;
  const r2 = hasArrayCurves ? curves[1] : null;

  if (!r1?.currents?.length && !r2?.currents?.length) {
    return (
      <div className="h-72 flex flex-col items-center justify-center text-slate-400 bg-slate-800/30 backdrop-blur-md rounded-xl border border-white/10 text-xs">
        <p>Run simulation or auto-coordination to plot IEC 60255 TCC curves</p>
      </div>
    );
  }

  // Merge R1 & R2 currents onto a sorted current axis (cap 999s non-trip to null so curve stays clean)
  const pointMap = new Map();

  (r1?.currents || []).forEach((curr, idx) => {
    const t = r1.times?.[idx];
    const cleanTime = t !== undefined && t < 100 ? Number(t.toFixed(3)) : null;
    if (!pointMap.has(curr)) pointMap.set(curr, { current: curr });
    pointMap.get(curr).upstream_time = cleanTime;
  });

  (r2?.currents || []).forEach((curr, idx) => {
    const t = r2.times?.[idx];
    const cleanTime = t !== undefined && t < 100 ? Number(t.toFixed(3)) : null;
    if (!pointMap.has(curr)) pointMap.set(curr, { current: curr });
    pointMap.get(curr).downstream_time = cleanTime;
  });

  const chartData = Array.from(pointMap.values())
    .filter((pt) => pt.upstream_time !== null || pt.downstream_time !== null)
    .sort((a, b) => a.current - b.current);

  const bus1Fault = faultAnalysis?.bus1_fault_amps ?? faultAnalysis?.bus_1_fault_current_a;
  const bus2Fault = faultAnalysis?.bus2_fault_amps ?? faultAnalysis?.bus_2_fault_current_a;

  return (
    <div className="bg-slate-800/40 backdrop-blur-md p-5 rounded-xl border border-white/15 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-white/10">
        <div>
          <h4 className="text-sm font-semibold text-white">Time-Current Characteristic (TCC)</h4>
          <p className="text-xs text-slate-400">
            IEC 60255-151 Curves ({r1?.curve_type || 'SI'} / {r2?.curve_type || 'SI'})
          </p>
        </div>
        <div className="flex items-center space-x-4 text-xs mt-2 sm:mt-0 font-value">
          <span className="flex items-center space-x-1.5 text-white">
            <span className="w-3 h-0.5 bg-white rounded-full" />
            <span>R1 (TMS {r1?.tms ?? '—'})</span>
          </span>
          <span className="flex items-center space-x-1.5 text-emerald-400">
            <span className="w-3 h-0.5 bg-emerald-400 rounded-full" />
            <span>R2 (TMS {r2?.tms ?? '—'})</span>
          </span>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
            <XAxis
              dataKey="current"
              type="number"
              domain={['dataMin', 'dataMax']}
              scale="log"
              stroke="#94a3b8"
              fontSize={11}
              tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v)}
              label={{ value: 'Fault Current (A, log)', position: 'insideBottom', offset: -12, fill: '#94a3b8', fontSize: 11 }}
            />
            <YAxis
              stroke="#94a3b8"
              fontSize={11}
              domain={[0, 'auto']}
              label={{ value: 'Trip Time (s)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: 'rgba(255,255,255,0.15)',
                borderRadius: '0.5rem',
                color: '#f8fafc',
                fontSize: '12px',
              }}
              formatter={(value, name) => [`${value} s`, name === 'upstream_time' ? 'R1 Upstream' : 'R2 Downstream']}
              labelFormatter={(label) => `Current: ${Number(label).toLocaleString()} A`}
            />

            {bus1Fault && (
              <ReferenceLine
                x={bus1Fault}
                stroke="#f87171"
                strokeDasharray="4 4"
                label={{ value: `Bus 1 (${Math.round(bus1Fault / 1000)}kA)`, fill: '#f87171', fontSize: 10, position: 'top' }}
              />
            )}
            {bus2Fault && (
              <ReferenceLine
                x={bus2Fault}
                stroke="#fbbf24"
                strokeDasharray="4 4"
                label={{ value: `Bus 2 (${Math.round(bus2Fault / 1000)}kA)`, fill: '#fbbf24', fontSize: 10, position: 'insideTopRight' }}
              />
            )}

            <Line
              type="monotone"
              dataKey="upstream_time"
              stroke="#ffffff"
              strokeWidth={2}
              dot={false}
              connectNulls
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="downstream_time"
              stroke="#34d399"
              strokeWidth={2}
              dot={false}
              connectNulls
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
