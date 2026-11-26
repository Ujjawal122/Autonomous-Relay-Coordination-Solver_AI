import {
  HiOutlineCheckCircle,
  HiOutlineDocumentText,
  HiOutlineExclamationCircle,
} from 'react-icons/hi';

/**
 * Parses a single `agent_steps` log string into structured fields for clean UI rendering.
 */
function parseStepLine(line) {
  const curve = line.match(/Curve:\s*([A-Z]+)/i)?.[1];
  const tms = line.match(/TMS:\s*([\d.]+)/i)?.[1];
  const ps = line.match(/PS:\s*([\d.]+)/i)?.[1];
  const cti = line.match(/CTI\s*=\s*([-\d.]+s)/i)?.[1];
  const ctiStatus = line.match(/CTI\s*=\s*[-\d.]+s\s*\(([^)]+)\)/i)?.[1];
  const arc = line.match(/Arc-Flash\s*=\s*([\d.]+\s*cal\/cm²)/i)?.[1];
  const arcStatus = line.match(/Arc-Flash\s*=\s*[\d.]+\s*cal\/cm²\s*\(([^)]+)\)/i)?.[1];

  return { curve, tms, ps, cti, ctiStatus, arc, arcStatus, raw: line };
}

/**
 * Formats an AI summary string cleanly:
 * - If the AI returned JSON or fenced JSON, extracts readable key/value entries.
 * - Otherwise splits into clean headings, bullet points, and paragraphs with bold spans.
 */
function formatSummaryBlocks(rawSummary) {
  if (!rawSummary || typeof rawSummary !== 'string') return [];

  const trimmed = rawSummary.trim();

  // Strip ```json ... ``` fences if present and try parsing JSON
  const fenceStripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (
    (fenceStripped.startsWith('{') && fenceStripped.endsWith('}')) ||
    (fenceStripped.startsWith('[') && fenceStripped.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(fenceStripped);
      const flatten = (obj, prefix = '') => {
        const rows = [];
        if (Array.isArray(obj)) {
          obj.forEach((item, idx) => {
            if (typeof item === 'object' && item !== null) {
              rows.push(...flatten(item, `${prefix ? `${prefix} ` : ''}#${idx + 1}`));
            } else {
              rows.push({ type: 'kv', label: prefix || `Item ${idx + 1}`, value: String(item) });
            }
          });
        } else if (typeof obj === 'object' && obj !== null) {
          Object.entries(obj).forEach(([k, v]) => {
            const label = (prefix ? `${prefix} — ` : '') + k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            if (typeof v === 'object' && v !== null) {
              rows.push(...flatten(v, label));
            } else {
              rows.push({ type: 'kv', label, value: String(v) });
            }
          });
        }
        return rows;
      };
      const rows = flatten(parsed);
      if (rows.length > 0) return rows;
    } catch {
      // Fall through to structured text parsing
    }
  }

  // Parse structured markdown / plain text into clean blocks
  const lines = trimmed.split(/\r?\n/);
  const blocks = [];

  lines.forEach((line) => {
    const clean = line.trim();
    if (!clean || clean === '---' || clean === '***') return;

    if (/^#{1,4}\s+/.test(clean)) {
      blocks.push({
        type: 'heading',
        text: clean.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, ''),
      });
    } else if (/^[-*•]\s+/.test(clean) || /^\d+\.\s+/.test(clean)) {
      blocks.push({
        type: 'bullet',
        text: clean.replace(/^([-*•]|\d+\.)\s+/, ''),
      });
    } else {
      blocks.push({
        type: 'paragraph',
        text: clean,
      });
    }
  });

  return blocks;
}

function renderInlineBold(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="text-white font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <span key={i} className="font-value text-emerald-300 bg-emerald-500/10 px-1.5 py-0.5 rounded">
          {part.slice(1, -1)}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function AiSummaryReport({ summary, agentSteps = [] }) {
  const blocks = formatSummaryBlocks(summary);
  const parsedSteps = agentSteps.map(parseStepLine);

  if (blocks.length === 0 && parsedSteps.length === 0) return null;

  return (
    <div className="bg-slate-800/40 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <div className="flex items-center space-x-2">
          <HiOutlineDocumentText className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            AI Protection Engineering Report
          </h3>
        </div>
        <span className="text-xs font-value text-slate-400">
          {parsedSteps.length} Solver Adjustment{parsedSteps.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Formatted Solver Iterations Timeline */}
      {parsedSteps.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Relay Tuning Sequence
          </div>
          <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-slate-950/40">
            {parsedSteps.map((s, idx) => {
              const ctiPass = s.ctiStatus?.toUpperCase() === 'PASS';
              const arcSafe = s.arcStatus?.toUpperCase().includes('SAFE');
              return (
                <div
                  key={idx}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-value text-[11px] font-semibold px-2 py-0.5 rounded bg-white/10 text-white">
                      Step {idx + 1}
                    </span>
                    {s.curve || s.tms ? (
                      <div className="font-value text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Curve: <strong className="text-white">{s.curve}</strong></span>
                        <span>TMS: <strong className="text-white">{s.tms}</strong></span>
                        {s.ps && <span>PS: <strong className="text-white">{s.ps}</strong></span>}
                      </div>
                    ) : (
                      <span className="text-slate-300">{s.raw}</span>
                    )}
                  </div>

                  {(s.cti || s.arc) && (
                    <div className="flex flex-wrap items-center gap-2 font-value">
                      {s.cti && (
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                            ctiPass
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-red-500/15 text-red-300'
                          }`}
                        >
                          {ctiPass ? (
                            <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                          ) : (
                            <HiOutlineExclamationCircle className="w-3.5 h-3.5" />
                          )}
                          <span>CTI {s.cti} ({s.ctiStatus})</span>
                        </span>
                      )}
                      {s.arc && (
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                            arcSafe
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          <span>Arc {s.arc}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Clean Formatted AI Narrative (No Raw JSON) */}
      {blocks.length > 0 && (
        <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
          {blocks.map((block, idx) => {
            if (block.type === 'kv') {
              return (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-white/10 last:border-b-0 gap-1"
                >
                  <span className="text-xs font-medium text-slate-400">{block.label}</span>
                  <span className="text-sm font-value font-semibold text-white">{block.value}</span>
                </div>
              );
            }
            if (block.type === 'heading') {
              return (
                <h4 key={idx} className="text-sm font-semibold text-white pt-2">
                  {block.text}
                </h4>
              );
            }
            if (block.type === 'bullet') {
              return (
                <div key={idx} className="flex items-start space-x-2.5 pl-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                  <p>{renderInlineBold(block.text)}</p>
                </div>
              );
            }
            return <p key={idx}>{renderInlineBold(block.text)}</p>;
          })}
        </div>
      )}
    </div>
  );
}
