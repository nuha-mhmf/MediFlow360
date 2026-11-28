import { AlertCircle, Clock, Info, MapPin, Ticket, UserCheck, XCircle } from 'lucide-react';
import { StatusBadge, TriageBadge } from '../common/StatusBadge';
import { formatTime, formatWaitTime } from '../../utils/formatters';

const STEPS = ['WAITING', 'CALLED', 'IN_CONSULTATION', 'COMPLETED'];

export default function DigitalTokenCard({ token, onCancel, cancelling }) {
  if (!token) return null;

  const activeStepIndex = STEPS.indexOf(token.status);
  const dept = token.departmentId || {};
  const isDoctorAvailable =
    token.isDoctorAvailable !== false &&
    token.predictionDetails?.isDoctorAvailable !== false;
  const prediction = token.predictionDetails;

  return (
    <div
      className={`rounded-2xl border bg-white shadow-sm overflow-hidden ${
        token.status === 'CALLED'
          ? 'border-sky-500 ring-2 ring-sky-200'
          : 'border-slate-200'
      }`}
    >
      {token.status === 'CALLED' && (
        <div className="bg-sky-600 text-white px-5 py-3 flex items-center justify-between">
          <div className="text-sm font-semibold">
            Your turn has arrived! Please proceed to{' '}
            <span className="underline">
              {token.counterNumber || 'Consultation Desk'}
            </span>
            .
          </div>
        </div>
      )}

      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600">
              <Ticket className="w-4 h-4" />
              Active Digital Queue Token
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                {token.tokenNumber}
              </span>
              <StatusBadge status={token.status} />
              <TriageBadge level={token.triageLevel} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className="font-medium text-slate-800">{dept.name}</span>
              {dept.location && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="w-3.5 h-3.5" />
                  {dept.location}
                </span>
              )}
              <span className="text-xs text-slate-400">
                Issued at {formatTime(token.issuedAt)}
              </span>
            </div>
          </div>

          {token.status === 'WAITING' && (
            <button
              onClick={() => onCancel(token._id)}
              disabled={cancelling}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              {cancelling ? 'Cancelling...' : 'Cancel Token'}
            </button>
          )}
        </div>

        {/* Live Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mt-6">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <p className="text-xs font-medium text-slate-500">Queue Position</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {token.status === 'WAITING' ? `#${token.position || 1}` : 'At Desk'}
            </p>
            {token.status === 'WAITING' && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                {token.patientsAhead ?? Math.max(0, (token.position || 1) - 1)} patient(s) ahead
              </p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Estimated Waiting Time
            </p>
            <p className={`text-2xl font-bold mt-1 ${isDoctorAvailable ? 'text-sky-700' : 'text-rose-600'}`}>
              {token.status === 'WAITING'
                ? formatWaitTime(token.estimatedWaitMinutes, isDoctorAvailable)
                : 'Now'}
            </p>
            {token.status === 'WAITING' && prediction?.minMinutes !== undefined && isDoctorAvailable && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                Expected window: ~{prediction.minMinutes}–{prediction.maxMinutes} min
              </p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" />
              Doctor Availability
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isDoctorAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className={`text-sm font-bold ${isDoctorAvailable ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isDoctorAvailable ? 'On Duty' : 'Away / On Break'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {dept.activeCounters || 1} counter(s) staffed (avg {dept.avgConsultationMinutes || 10}m)
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <p className="text-xs font-medium text-slate-500">Assigned Counter</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {token.counterNumber || 'Pending'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Room updates upon call
            </p>
          </div>
        </div>

        {/* Dynamic Prediction Disclaimer Notice */}
        <div className="mt-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Notice:</span> Estimated waiting times are intelligent algorithmic predictions based on current queue depth, doctor availability, and average consultation durations. Predictions are not guaranteed and may fluctuate as emergency or urgent cases are triaged.
          </div>
        </div>

        {/* Status Progress Bar */}
        <div className="mt-6">
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((step, idx) => {
              const reached = activeStepIndex >= idx;
              return (
                <div key={step} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      reached ? 'bg-sky-600' : 'bg-slate-200'
                    }`}
                  />
                  <p
                    className={`text-[11px] font-medium text-center ${
                      reached ? 'text-sky-700' : 'text-slate-400'
                    }`}
                  >
                    {step.replace('_', ' ')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
