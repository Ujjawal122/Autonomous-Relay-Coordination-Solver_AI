import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HiOutlineUser,
  HiOutlineMail,
  HiOutlineLockClosed,
  HiOutlineBadgeCheck,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineArrowRight,
  HiOutlineExclamation,
  HiOutlineChevronRight,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import PowerGridBackground from './PowerGridBackground';

export default function LandingPage() {
  const { login, register } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSpecs, setShowSpecs] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    full_name: '',
    password: '',
    role: 'engineer',
  });

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await register({
          username: formData.username.trim(),
          email: formData.email.trim(),
          password: formData.password,
          full_name: formData.full_name.trim() || undefined,
          role: 'engineer',
        });
      } else {
        await login(formData.username.trim(), formData.password);
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail[0]?.msg || 'Validation failed. Please check your inputs.');
      } else {
        setError('Unable to reach GridGuard API. Ensure FastAPI backend is running on port 8000.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 bg-dot-matrix text-slate-100 flex flex-col justify-between selection:bg-white selection:text-slate-950 relative">
      <PowerGridBackground faultStatus={showSpecs ? 'simulating' : 'nominal'} />
      <div className="relative z-10 flex flex-col justify-between min-h-screen">
      {/* Sleek Top Navigation Bar (Bentley-style dark bar) */}
      <header className="bg-slate-950/95 border-b border-white/10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <span className="font-bold text-xl tracking-tight text-white">
              GridGuard
            </span>
            <nav className="hidden md:flex items-center space-x-7 text-sm font-medium text-slate-300">
              <span className="hover:text-white transition cursor-default">Fault Analysis</span>
              <span className="hover:text-white transition cursor-default">IEC 60255 Curves</span>
              <span className="hover:text-white transition cursor-default">IEEE 1584 Arc-Flash</span>
              <span className="hover:text-white transition cursor-default">Auto-Coordinator</span>
            </nav>
          </div>

          <div className="flex items-center space-x-4 text-sm text-slate-300">
            <span className="hidden sm:inline-flex items-center space-x-2 text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>11 kV / 0.415 kV Engine</span>
            </span>
            <span className="text-white/20 hidden sm:inline">|</span>
            <button
              type="button"
              onClick={() => handleModeSwitch('login')}
              className="text-sm font-medium text-slate-200 hover:text-white transition cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Main Open Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 lg:py-16 flex flex-col justify-center">
        {/* Top Breadcrumb Pill */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-10 lg:mb-14"
        >
          <span className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded bg-slate-950/90 border border-white/10 text-xs font-medium text-slate-400">
            <span>GridGuard</span>
            <span>/</span>
            <span className="text-slate-100">Power System Protection</span>
          </span>
        </motion.div>

        {/* Split Layout: Open Left Content + Right Frosted Auth Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* LEFT: Spacious, Unboxed Editorial Content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="lg:col-span-7 space-y-8"
          >
            <div className="space-y-5">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.85rem] font-semibold tracking-tight text-white leading-[1.08]">
                Greater safety.
                <br />
                Deeper coordination.
              </h1>

              <p className="text-lg sm:text-xl text-slate-300 max-w-xl leading-relaxed font-normal">
                Simulate 3-phase symmetrical faults, verify IEC 60255-151 relay selectivity,
                and eliminate IEEE 1584 arc-flash hazards with deterministic physics.
              </p>
            </div>

            {/* Unboxed Clean Metrics Strip (hairline dividers only, NO boxes) */}
            <div className="pt-2 flex flex-wrap items-center gap-y-4 divide-x divide-white/15">
              <div className="pr-6 sm:pr-8">
                <div className="text-sm text-slate-400 font-medium">Short-Circuit Solver</div>
                <div className="text-base font-value font-semibold text-white mt-0.5">
                  Per-Unit Bus 1 &amp; 2
                </div>
              </div>
              <div className="px-6 sm:px-8">
                <div className="text-sm text-slate-400 font-medium">Selectivity Margin</div>
                <div className="text-base font-value font-semibold text-emerald-400 mt-0.5">
                  CTI &ge; 0.30s Verified
                </div>
              </div>
              <div className="pl-6 sm:pl-8">
                <div className="text-sm text-slate-400 font-medium">Arc-Flash Limit</div>
                <div className="text-base font-value font-semibold text-white mt-0.5">
                  &lt; 8.0 cal/cm² (PPE 2)
                </div>
              </div>
            </div>

            {/* Clean Architectural Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('register')}
                className="px-6 py-3 bg-white hover:bg-slate-200 text-slate-950 text-sm sm:text-base font-semibold rounded-sm inline-flex items-center space-x-2 transition cursor-pointer"
              >
                <span>Create Engineer Account</span>
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowSpecs((prev) => !prev)}
                className="px-6 py-3 bg-transparent hover:bg-white/5 text-white text-sm sm:text-base font-medium border border-white/30 rounded-sm transition cursor-pointer"
              >
                {showSpecs ? 'Hide Engineering Standards' : 'Read our protection standards'}
              </button>
            </div>

            {/* Expandable Minimal Standards Note (no heavy box) */}
            <AnimatePresence>
              {showSpecs && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-l-2 border-emerald-400/70 pl-4 py-1 text-sm text-slate-300 space-y-1.5 max-w-xl"
                >
                  <p>
                    <strong className="text-white">IEC 60255-151:</strong> Standard Inverse (SI),
                    Very Inverse (VI), and Extremely Inverse (EI) overcurrent relay curves.
                  </p>
                  <p>
                    <strong className="text-white">IEEE 1584 &amp; Closed-Loop Tuning:</strong>{' '}
                    Every AI-proposed TMS adjustment is verified by the Python physics solver before approval.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* RIGHT: Frosted Translucent Login & Sign Up Surface */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
            className="lg:col-span-5"
          >
            <div className="bg-slate-800/45 backdrop-blur-xl border border-white/15 rounded-xl p-7 sm:p-8 shadow-2xl">
              {/* Top Heading */}
              <div className="mb-6">
                <h2 className="text-2xl font-semibold text-white tracking-tight">
                  {mode === 'login' ? 'Sign in to GridGuard' : 'Register as Engineer'}
                </h2>
                <p className="text-sm text-slate-300/80 mt-1">
                  {mode === 'login'
                    ? 'Enter your credentials to open the simulation & coordination console.'
                    : 'Create your account to run live fault audits and relay optimization.'}
                </p>
              </div>

              {/* Smooth Mode Switcher */}
              <div className="grid grid-cols-2 p-1 bg-slate-950/60 border border-white/10 rounded-lg mb-6 relative">
                {['login', 'register'].map((tab) => {
                  const active = mode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => handleModeSwitch(tab)}
                      className={`relative z-10 py-2.5 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                        active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="authModePill"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          className="absolute inset-0 bg-white rounded-md -z-10 shadow-sm"
                        />
                      )}
                      {tab === 'login' ? 'Sign In' : 'Sign Up'}
                    </button>
                  );
                })}
              </div>

              {/* Error Banner */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="mb-4 p-3 rounded-lg bg-red-950/70 border border-red-500/40 text-red-200 text-sm flex items-start space-x-2"
                  >
                    <HiOutlineExclamation className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    {mode === 'login' ? 'Username or Email' : 'Username'}
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                      <HiOutlineUser className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder={mode === 'login' ? 'username or email' : 'e.g. ujjawal_eng'}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950/60 border border-white/15 rounded-lg text-base text-white placeholder-slate-500 focus:outline-none focus:border-white/50 transition"
                    />
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {mode === 'register' && (
                    <motion.div
                      key="reg-extra"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4 overflow-hidden"
                    >
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1.5">
                          Work Email
                        </label>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                            <HiOutlineMail className="w-4 h-4" />
                          </span>
                          <input
                            type="email"
                            required={mode === 'register'}
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="engineer@gridguard.ai"
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-950/60 border border-white/15 rounded-lg text-base text-white placeholder-slate-500 focus:outline-none focus:border-white/50 transition"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1.5">
                          Full Name <span className="text-slate-500">(Optional)</span>
                        </label>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                            <HiOutlineBadgeCheck className="w-4 h-4" />
                          </span>
                          <input
                            type="text"
                            value={formData.full_name}
                            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                            placeholder="Protection Engineer"
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-950/60 border border-white/15 rounded-lg text-base text-white placeholder-slate-500 focus:outline-none focus:border-white/50 transition"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                      <HiOutlineLockClosed className="w-4 h-4" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-9 pr-10 py-2.5 bg-slate-950/60 border border-white/15 rounded-lg text-base text-white placeholder-slate-500 focus:outline-none focus:border-white/50 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <HiOutlineEyeOff className="w-4 h-4" /> : <HiOutlineEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.99 }}
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-4 rounded-lg bg-white hover:bg-slate-200 text-slate-950 font-semibold text-base flex items-center justify-center space-x-2 transition disabled:opacity-50 cursor-pointer"
                >
                  <span>
                    {loading
                      ? 'Authenticating...'
                      : mode === 'login'
                      ? 'Sign In'
                      : 'Create Account'}
                  </span>
                  {!loading && <HiOutlineArrowRight className="w-4 h-4" />}
                </motion.button>
              </form>

              <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span>JWT Bearer Auth</span>
                <span>MongoDB Atlas</span>
              </div>
            </div>
          </motion.div>

        </div>
      </main>

      {/* Minimal Bottom Strip */}
      <footer className="border-t border-white/10 bg-slate-950/70 py-4 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>GridGuard Protection Engineering Suite</span>
          <span>IEC 60255-151 &bull; IEEE 1584 Arc-Flash Compliance</span>
        </div>
      </footer>
      </div>
    </div>
  );
}
