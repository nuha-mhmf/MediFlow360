const STATUS_STYLES = {
  WAITING: 'bg-amber-50/90 text-amber-800 border-amber-200/90 shadow-2xs font-semibold',
  CALLED: 'bg-sky-500 text-white border-sky-600 shadow-sm animate-pulse font-bold',
  IN_CONSULTATION: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/90 shadow-2xs font-semibold',
  COMPLETED: 'bg-emerald-50/90 text-emerald-800 border-emerald-200/90 shadow-2xs font-semibold',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200/80',
  NO_SHOW: 'bg-rose-50 text-rose-800 border-rose-200/90 font-semibold',
};

const TRIAGE_STYLES = {
  NORMAL: 'bg-slate-50 text-slate-700 border-slate-200/80',
  URGENT: 'bg-amber-50 text-amber-900 border-amber-300 font-bold',
  EMERGENCY: 'bg-rose-500 text-white border-rose-600 font-extrabold shadow-sm animate-pulse',
};

export const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] uppercase tracking-wider border ${
      STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
    }`}
  >
    {status?.replace('_', ' ')}
  </span>
);

export const TriageBadge = ({ level }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] uppercase tracking-wider border ${
      TRIAGE_STYLES[level] || TRIAGE_STYLES.NORMAL
    }`}
  >
    {level}
  </span>
);
