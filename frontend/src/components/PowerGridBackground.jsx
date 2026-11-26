import { motion } from 'framer-motion';
import {
  HiOutlineLightningBolt,
  HiOutlineShieldCheck,
  HiOutlineChip,
  HiOutlineExclamation,
  HiOutlineStatusOnline,
} from 'react-icons/hi';

// Custom SVG power-system symbols (Transformer & Circuit Breaker)
function TransformerSymbol({ className }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <circle cx="18" cy="24" r="10" />
      <circle cx="30" cy="24" r="10" />
      <line x1="2" y1="24" x2="8" y2="24" />
      <line x1="40" y1="24" x2="46" y2="24" />
    </svg>
  );
}

function BreakerSymbol({ className }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <rect x="14" y="14" width="20" height="20" rx="2" />
      <line x1="4" y1="24" x2="14" y2="24" />
      <line x1="34" y1="24" x2="44" y2="24" />
      <line x1="19" y1="19" x2="29" y2="29" />
    </svg>
  );
}

function SineWaveSymbol({ className }) {
  return (
    <svg viewBox="0 0 64 32" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M2 16 C10 2, 18 2, 26 16 C34 30, 42 30, 50 16 C54 9, 58 9, 62 16" />
    </svg>
  );
}

const NODES = [
  { id: 'bolt-1', type: 'bolt', x: '8%', y: '18%', size: 'w-9 h-9', dx: 18, dy: -14, dur: 11 },
  { id: 'tx-1', type: 'tx', x: '24%', y: '72%', size: 'w-12 h-12', dx: -16, dy: 18, dur: 14 },
  { id: 'wave-1', type: 'wave', x: '46%', y: '14%', size: 'w-16 h-8', dx: 24, dy: 10, dur: 12 },
  { id: 'breaker-1', type: 'breaker', x: '68%', y: '24%', size: 'w-11 h-11', dx: -18, dy: -16, dur: 13 },
  { id: 'relay-1', type: 'chip', x: '86%', y: '68%', size: 'w-10 h-10', dx: 14, dy: -20, dur: 10 },
  { id: 'bolt-2', type: 'bolt', x: '82%', y: '16%', size: 'w-8 h-8', dx: -20, dy: 16, dur: 9 },
  { id: 'shield-1', type: 'shield', x: '14%', y: '48%', size: 'w-10 h-10', dx: 14, dy: 16, dur: 15 },
  { id: 'tx-2', type: 'tx', x: '56%', y: '78%', size: 'w-12 h-12', dx: 20, dy: -12, dur: 16 },
  { id: 'pulse-1', type: 'online', x: '36%', y: '42%', size: 'w-9 h-9', dx: -14, dy: -14, dur: 11 },
  { id: 'fault-1', type: 'alert', x: '74%', y: '46%', size: 'w-9 h-9', dx: 16, dy: 14, dur: 10 },
];

/**
 * Ambient power-system icon layer that reacts dynamically to faultStatus:
 * 'nominal' | 'simulating' | 'fault' | 'safe'
 */
export default function PowerGridBackground({ faultStatus = 'nominal' }) {
  const isFault = faultStatus === 'fault';
  const isSimulating = faultStatus === 'simulating';
  const isSafe = faultStatus === 'safe';

  const speedFactor = isFault ? 0.42 : isSimulating ? 0.55 : 1;

  const colorClass = isFault
    ? 'text-red-400/20'
    : isSafe
    ? 'text-emerald-400/18'
    : isSimulating
    ? 'text-amber-300/20'
    : 'text-slate-400/12';

  const renderIcon = (node) => {
    switch (node.type) {
      case 'bolt':
        return <HiOutlineLightningBolt className={node.size} />;
      case 'tx':
        return <TransformerSymbol className={node.size} />;
      case 'breaker':
        return <BreakerSymbol className={node.size} />;
      case 'wave':
        return <SineWaveSymbol className={node.size} />;
      case 'chip':
        return <HiOutlineChip className={node.size} />;
      case 'shield':
        return <HiOutlineShieldCheck className={node.size} />;
      case 'online':
        return <HiOutlineStatusOnline className={node.size} />;
      case 'alert':
        return isFault ? (
          <HiOutlineExclamation className={node.size} />
        ) : (
          <BreakerSymbol className={node.size} />
        );
      default:
        return <HiOutlineLightningBolt className={node.size} />;
    }
  };

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-0"
    >
      {/* Subtle animated power bus line across the background */}
      <div className="absolute top-1/2 inset-x-0 h-px bg-white/[0.04]">
        <motion.div
          animate={{ x: ['-20%', '120%'] }}
          transition={{
            repeat: Infinity,
            duration: isFault ? 1.6 : isSimulating ? 2.4 : 6,
            ease: 'linear',
          }}
          className={`h-full w-48 ${
            isFault
              ? 'bg-gradient-to-r from-transparent via-red-400/40 to-transparent'
              : isSafe
              ? 'bg-gradient-to-r from-transparent via-emerald-400/35 to-transparent'
              : 'bg-gradient-to-r from-transparent via-white/25 to-transparent'
          }`}
        />
      </div>

      {/* Floating power system icons */}
      {NODES.map((node) => (
        <motion.div
          key={node.id}
          style={{ left: node.x, top: node.y }}
          animate={{
            x: [0, node.dx, -node.dx * 0.5, 0],
            y: [0, node.dy, -node.dy * 0.6, 0],
            scale: isFault ? [1, 1.14, 0.96, 1] : [1, 1.04, 1],
            rotate: node.type === 'bolt' || node.type === 'alert' ? [0, 5, -5, 0] : [0, 2, -2, 0],
          }}
          transition={{
            repeat: Infinity,
            duration: node.dur * speedFactor,
            ease: 'easeInOut',
          }}
          className={`absolute transition-colors duration-500 ${colorClass}`}
        >
          {renderIcon(node)}
        </motion.div>
      ))}
    </div>
  );
}
