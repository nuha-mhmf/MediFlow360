import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, CheckCircle2, Clock, Shield, ShieldCheck, Sparkles, Stethoscope, User, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Patient',
    desc: 'Join queues, live ETA & notifications',
    email: 'patient@mediflow360.com',
    password: 'patient123',
    icon: User,
    badge: 'border-sky-200/90 bg-sky-50/60 hover:bg-sky-100/80 text-sky-800',
  },
  {
    role: 'Hospital Staff',
    desc: 'Call next, triage & room dispatch',
    email: 'staff@mediflow360.com',
    password: 'staff123',
    icon: Stethoscope,
    badge: 'border-emerald-200/90 bg-emerald-50/60 hover:bg-emerald-100/80 text-emerald-800',
  },
  {
    role: 'Administrator',
    desc: 'Department capacity & flow analytics',
    email: 'admin@mediflow360.com',
    password: 'admin123',
    icon: ShieldCheck,
    badge: 'border-indigo-200/90 bg-indigo-50/60 hover:bg-indigo-100/80 text-indigo-800',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'staff') navigate('/staff');
    else navigate('/patient');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      redirectByRole(user.role);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async (account) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    setSubmitting(true);
    try {
      const user = await login(account.email, account.password);
      redirectByRole(user.role);
    } catch (err) {
      setError(err.response?.data?.message || 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between selection:bg-sky-500 selection:text-white relative overflow-hidden">
      {/* Background Decorative Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Brand Bar */}
      <header className="relative z-10 max-w-7xl mx-auto w-full px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-400 text-slate-950 flex items-center justify-center shadow-lg shadow-sky-500/25">
            <Activity className="w-5 h-5 stroke-[2.4]" />
          </div>
          <div>
            <span className="font-extrabold text-xl text-white tracking-tight">MediFlow 360</span>
            <span className="text-xs text-sky-400 font-mono ml-2 font-semibold">ENTERPRISE</span>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
          <Shield className="w-4 h-4 text-emerald-400" />
          <span>HIPAA-Conscious Architecture</span>
        </div>
      </header>

      {/* Center Grid */}
      <main className="relative z-10 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Hospital Platform Value */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-950/80 border border-sky-800/60 text-sky-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Next-Gen Outpatient Flow Management
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Eliminate Waiting Room Bottlenecks. <br />
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-teal-300 bg-clip-text text-transparent">
              In Real Time.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-xl">
            MediFlow 360 synchronizes outpatient queues, dynamic consultation predictions, and clinical triage priority—delivering predictable patient journeys while empowering staff.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2 max-w-lg">
            <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60">
              <div className="text-2xl font-black text-white font-mono">~35%</div>
              <div className="text-xs text-slate-400 mt-1">Reduced Idle Waiting</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60">
              <div className="text-2xl font-black text-emerald-400 font-mono">100%</div>
              <div className="text-xs text-slate-400 mt-1">Live Queue Sync</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60">
              <div className="text-2xl font-black text-sky-400 font-mono">3-Tier</div>
              <div className="text-xs text-slate-400 mt-1">Clinical Triage</div>
            </div>
          </div>
        </div>

        {/* Right Column: High-End Auth Card */}
        <div className="lg:col-span-5 bg-white text-slate-900 rounded-3xl shadow-2xl p-7 sm:p-8 border border-slate-100">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Portal Sign In</h2>
            <p className="text-xs text-slate-500 mt-1">
              Authenticate using your hospital account credentials
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Hospital Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@mediflow360.com"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 font-medium transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 font-medium transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-600/20 active:scale-[0.99]"
            >
              {submitting ? 'Authenticating...' : 'Sign In to Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Selector */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                1-Click Demo Evaluation
              </span>
              <span className="text-[10px] font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md">
                Pre-Configured
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acct) => {
                const Icon = acct.icon;
                return (
                  <button
                    key={acct.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoFill(acct)}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all ${acct.badge}`}
                  >
                    <Icon className="w-4 h-4 mb-1" />
                    <span className="text-xs font-bold leading-tight">{acct.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500 font-medium">
            New outpatient?{' '}
            <Link to="/register" className="font-bold text-sky-600 hover:text-sky-700 underline">
              Register digital patient account
            </Link>
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 max-w-7xl mx-auto w-full px-6 py-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4">
        <div>© 2026 MediFlow 360 Inc. Clinical Operations Suite.</div>
        <div className="flex items-center gap-4">
          <span className="hover:text-slate-400 cursor-pointer">Protocol Architecture</span>
          <span>·</span>
          <span className="hover:text-slate-400 cursor-pointer">Privacy & Governance</span>
          <span>·</span>
          <span className="text-emerald-400 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Systems Operational
          </span>
        </div>
      </footer>
    </div>
  );
}
