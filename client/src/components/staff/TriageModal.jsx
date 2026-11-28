import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

const TRIAGE_OPTIONS = [
  {
    value: 'NORMAL',
    label: 'Normal (Standard FIFO)',
    desc: 'Routine consultation, standard waiting order.',
  },
  {
    value: 'URGENT',
    label: 'Urgent Priority',
    desc: 'High fever, elderly, pregnant, or acute discomfort.',
  },
  {
    value: 'EMERGENCY',
    label: 'Emergency Triage',
    desc: 'Critical symptoms — jumps immediately to front of queue.',
  },
];

export default function TriageModal({ token, onClose, onSave, saving }) {
  const [triageLevel, setTriageLevel] = useState(token?.triageLevel || 'NORMAL');
  const [triageNotes, setTriageNotes] = useState(token?.triageNotes || '');

  if (!token) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(token._id, { triageLevel, triageNotes });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-slate-900">
              Manage Triage — {token.tokenNumber}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-sm text-slate-600">
            Patient:{' '}
            <span className="font-semibold text-slate-900">
              {token.patientId?.name || 'Patient'}
            </span>
          </div>

          <div className="space-y-2">
            {TRIAGE_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
                  triageLevel === opt.value
                    ? 'border-sky-500 bg-sky-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="triageLevel"
                    value={opt.value}
                    checked={triageLevel === opt.value}
                    onChange={(e) => setTriageLevel(e.target.value)}
                    className="text-sky-600"
                  />
                  <span className="text-sm font-semibold text-slate-900">
                    {opt.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 ml-6 mt-0.5">{opt.desc}</p>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Operational Triage Protocol Note
            </label>
            <textarea
              rows={3}
              value={triageNotes}
              onChange={(e) => setTriageNotes(e.target.value)}
              placeholder="e.g., Approved triage priority escalation — Protocol Level 1"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Triage Priority'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
