import { Activity, LogOut, Radio, ShieldCheck, Stethoscope, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

const ROLE_CONFIG = {
  patient: { label: 'Patient Portal', icon: User, color: 'bg-sky-50 text-sky-700 border border-sky-200/80 shadow-xs' },
  staff: { label: 'Clinical Staff Desk', icon: Stethoscope, color: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs' },
  admin: { label: 'Operations Analytics', icon: ShieldCheck, color: 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-xs' },
};

export default function Navbar({ rightSlot }) {
  const { user, logout } = useAuth();
  const { connected, toasts, dismissToast } = useSocket();

  const roleMeta = ROLE_CONFIG[user?.role] || ROLE_CONFIG.patient;
  const RoleIcon = roleMeta.icon;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative group cursor-pointer">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-sky-500/20 ring-2 ring-sky-100 transition-transform group-hover:scale-105">
                <Activity className="w-5 h-5 text-white stroke-[2.2]" />
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-lg bg-gradient-to-r from-slate-900 via-slate-800 to-sky-900 bg-clip-text">
                  MediFlow 360
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 font-mono">
                  v2.0
                </span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${roleMeta.color}`}
                >
                  <RoleIcon className="w-3.5 h-3.5" />
                  {roleMeta.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block font-medium">
                Hospital Queue Orchestration & Real-time Triage
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90 shadow-2xs'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
              title="Real-time Socket.IO synchronization status"
            >
              <Radio className={`w-3.5 h-3.5 ${connected ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}`} />
              <span className="hidden md:inline font-mono">{connected ? 'Live Sync Active' : 'Connecting...'}</span>
            </span>

            {rightSlot}

            {user && (
              <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
                <div className="hidden md:block text-right">
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    {user.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:text-rose-700 hover:bg-rose-50/80 border border-slate-200 hover:border-rose-200 transition-all shadow-xs"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Real-time Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-2xl border shadow-xl p-4 bg-white/95 backdrop-blur-md transition-all animate-in slide-in-from-bottom-3 ${
                toast.type === 'CALLED'
                  ? 'border-sky-500 ring-4 ring-sky-100 shadow-sky-500/10'
                  : 'border-slate-200/90'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div>
                  <div className="flex items-center gap-1.5">
                    {toast.type === 'CALLED' && (
                      <span className="w-2 h-2 rounded-full bg-sky-500 animate-ping" />
                    )}
                    <p className="text-sm font-bold text-slate-900">
                      {toast.title}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed font-medium">{toast.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-xs text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
