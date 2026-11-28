const STATUS_STYLES = {
  WAITING: 'bg-amber-50 text-amber-700 border-amber-200',
  CALLED: 'bg-sky-50 text-sky-700 border-sky-200 animate-pulse',
  IN_CONSULTATION: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  NO_SHOW: 'bg-rose-50 text-rose-700 border-rose-200',
};

const TRIAGE_STYLES = {
  NORMAL: 'bg-slate-100 text-slate-700 border-slate-200',
  URGENT: 'bg-orange-50 text-orange-700 border-orange-200',
  EMERGENCY: 'bg-red-100 text-red-800 border-red-300 font-semibold',
};

export const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
      STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
    }`}
  >
    {status?.replace('_', ' ')}
  </span>
);

export const TriageBadge = ({ level }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
      TRIAGE_STYLES[level] || TRIAGE_STYLES.NORMAL
    }`}
  >
    {level}
  </span>
);
