import { Activity, LogOut, Radio, ShieldCheck, Stethoscope, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

const ROLE_CONFIG = {
  patient: { label: 'Patient Portal', icon: User, color: 'bg-sky-100 text-sky-800' },
  staff: { label: 'Hospital Staff', icon: Stethoscope, color: 'bg-emerald-100 text-emerald-800' },
  admin: { label: 'Admin Analytics', icon: ShieldCheck, color: 'bg-violet-100 text-violet-800' },
};

export default function Navbar({ rightSlot }) {
  const { user, logout } = useAuth();
  const { connected, toasts, dismissToast } = useSocket();

  const roleMeta = ROLE_CONFIG[user?.role] || ROLE_CONFIG.patient;
  const RoleIcon = roleMeta.icon;

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight text-lg">
                  MediFlow 360
                </span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${roleMeta.color}`}
                >
                  <RoleIcon className="w-3.5 h-3.5" />
                  {roleMeta.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">
                Smart Hospital Queue & Triage Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
              title="Real-time Socket.IO connection"
            >
              <Radio className={`w-3.5 h-3.5 ${connected ? 'animate-pulse' : ''}`} />
              <span className="hidden md:inline">{connected ? 'Live Sync' : 'Connecting...'}</span>
            </span>

            {rightSlot}

            {user && (
              <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
                <div className="hidden md:block text-right">
                  <div className="text-sm font-medium text-slate-800 leading-tight">
                    {user.name}
                  </div>
                  <div className="text-xs text-slate-500">{user.email}</div>
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Real-time Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl border shadow-lg p-4 bg-white transition-all ${
                toast.type === 'CALLED'
                  ? 'border-sky-500 ring-2 ring-sky-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {toast.title}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{toast.message}</p>
                </div>
                <button
                  onClick={() => dismissToast(toast.id)}
                  className="text-xs text-slate-400 hover:text-slate-600"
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
