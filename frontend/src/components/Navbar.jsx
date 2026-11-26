import { motion } from 'framer-motion';
import {
  HiOutlineShieldCheck,
  HiOutlineLogout,
  HiOutlineChip,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 bg-slate-950/95 border-b border-white/10 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        {/* Brand & Nav */}
        <div className="flex items-center space-x-8">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className="font-bold text-xl tracking-tight text-white cursor-pointer"
          >
            GridGuard
          </button>

          <nav className="flex items-center space-x-1">
            <button
              onClick={() => setActiveTab('simulator')}
              className={`relative px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center space-x-2 cursor-pointer ${
                activeTab === 'simulator' ? 'text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {activeTab === 'simulator' && (
                <motion.div
                  layoutId="navActiveTab"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-md"
                />
              )}
              <HiOutlineShieldCheck className="w-4 h-4 relative z-10" />
              <span className="relative z-10">Physics Simulator</span>
            </button>

            <button
              onClick={() => setActiveTab('ai-coordination')}
              className={`relative px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center space-x-2 cursor-pointer ${
                activeTab === 'ai-coordination' ? 'text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {activeTab === 'ai-coordination' && (
                <motion.div
                  layoutId="navActiveTab"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-md"
                />
              )}
              <HiOutlineChip className="w-4 h-4 relative z-10" />
              <span className="relative z-10">Auto-Coordinator</span>
            </button>
          </nav>
        </div>

        {/* Operator & Sign Out */}
        {user && (
          <div className="flex items-center space-x-4">
            <div className="hidden sm:flex items-center space-x-2 text-sm text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="font-medium text-white">{user.username}</span>
              <span className="text-slate-500">({user.role || 'engineer'})</span>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="px-3 py-1.5 rounded-md text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 border border-white/15 flex items-center space-x-1.5 transition cursor-pointer"
            >
              <HiOutlineLogout className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
