import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Megaphone,
  Play,
  Stethoscope,
  UserX,
  Users,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/common/Navbar';
import { StatusBadge, TriageBadge } from '../components/common/StatusBadge';
import TriageModal from '../components/staff/TriageModal';
import { formatTime, formatWaitTime } from '../utils/formatters';

export default function StaffDashboard() {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [departments, setDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState(
    user?.departmentId?._id || user?.departmentId || ''
  );
  const [counterNumber, setCounterNumber] = useState('Room 1');

  const [queueState, setQueueState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [triageTarget, setTriageTarget] = useState(null);
  const [error, setError] = useState('');

  // Load department list
  useEffect(() => {
    const loadDepts = async () => {
      try {
        const { data } = await api.get('/departments');
        const list = data.departments || [];
        setDepartments(list);
        if (!selectedDeptId && list.length > 0) {
          setSelectedDeptId(list[0]._id);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load departments');
      }
    };
    loadDepts();
  }, []);

  const fetchQueue = useCallback(async () => {
    if (!selectedDeptId) return;
    try {
      const { data } = await api.get(`/queue/department/${selectedDeptId}`);
      setQueueState(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch department queue');
    } finally {
      setLoading(false);
    }
  }, [selectedDeptId]);

  useEffect(() => {
    setLoading(true);
    fetchQueue();
  }, [fetchQueue]);

  // Real-time department queue updates
  useEffect(() => {
    if (!socket || !selectedDeptId) return;
    socket.emit('join:department', selectedDeptId);

    const handleQueueUpdate = (updatedState) => {
      if (String(updatedState?.department?._id) === String(selectedDeptId)) {
        setQueueState(updatedState);
      }
    };

    socket.on('queue:updated', handleQueueUpdate);

    return () => {
      socket.emit('leave:department', selectedDeptId);
      socket.off('queue:updated', handleQueueUpdate);
    };
  }, [socket, selectedDeptId]);

  const handleCallNext = async () => {
    if (!selectedDeptId) return;
    setError('');
    setActionLoading(true);
    try {
      const { data } = await api.post(
        `/queue/department/${selectedDeptId}/call-next`,
        { counterNumber }
      );
      if (data.queueState) setQueueState(data.queueState);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to call next patient');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusUpdate = async (tokenId, status) => {
    setError('');
    setActionLoading(true);
    try {
      const { data } = await api.patch(`/queue/tokens/${tokenId}/status`, {
        status,
        counterNumber,
      });
      if (data.queueState) setQueueState(data.queueState);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveTriage = async (tokenId, payload) => {
    setError('');
    setActionLoading(true);
    try {
      const { data } = await api.patch(`/queue/tokens/${tokenId}/triage`, payload);
      if (data.queueState) setQueueState(data.queueState);
      setTriageTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update triage priority');
    } finally {
      setActionLoading(false);
    }
  };

  const waitingQueue = queueState?.waitingQueue || [];
  const nowServing = queueState?.nowServing || [];
  const stats = queueState?.stats || {};

  return (
    <div className="min-h-screen bg-slate-50/60 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        {/* Top Controls Header */}
        <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Active Department Desk
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs transition-all cursor-pointer"
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Assigned Desk / Room
              </label>
              <input
                type="text"
                value={counterNumber}
                onChange={(e) => setCounterNumber(e.target.value)}
                className="w-36 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 focus:bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs transition-all"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <div className="flex items-center gap-5 px-5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs shadow-2xs">
              <div>
                <span className="text-slate-500 font-medium">In Queue:</span>{' '}
                <strong className="text-slate-900 text-sm font-bold font-mono ml-1">
                  {stats.waitingCount ?? 0}
                </strong>
              </div>
              <div className="h-4 w-px bg-slate-200" />
              <div>
                <span className="text-slate-500 font-medium">Completed:</span>{' '}
                <strong className="text-emerald-700 text-sm font-bold font-mono ml-1">
                  {stats.completedTodayCount ?? 0}
                </strong>
              </div>
            </div>

            <button
              onClick={handleCallNext}
              disabled={actionLoading || waitingQueue.length === 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-40 text-white font-bold text-sm shadow-md shadow-sky-600/20 active:scale-[0.99] transition-all"
            >
              <Megaphone className="w-4 h-4 stroke-[2.2]" />
              Call Next Patient
            </button>
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Now Serving / Active Consultations */}
        <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-100 text-sky-700">
                <Stethoscope className="w-4 h-4 stroke-[2.4]" />
              </span>
              <h2 className="font-bold text-slate-900 tracking-tight">
                Currently Called & In Consultation
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              Active Desk Consultations
            </span>
          </div>

          {nowServing.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50/80 border border-dashed border-slate-200 text-center text-xs font-medium text-slate-500">
              No patient currently called or inside the consultation room. Click{' '}
              <strong className="text-sky-700">Call Next Patient</strong> above to admit the highest-triage patient.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {nowServing.map((token) => (
                <div
                  key={token._id}
                  className="p-5 rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/60 to-white shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-3xl font-black font-mono tracking-tight text-slate-900">
                          {token.tokenNumber}
                        </span>
                        <StatusBadge status={token.status} />
                        <TriageBadge level={token.triageLevel} />
                      </div>
                      <p className="text-sm font-bold text-slate-800 mt-2">
                        {token.patientId?.name || 'Patient'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-medium">
                        {token.counterNumber || 'Counter 1'} · Called at{' '}
                        {formatTime(token.calledAt)}
                      </p>
                      {token.visitType && (
                        <p className="text-xs text-slate-600 mt-1.5 font-semibold">
                          Visit Type: {token.visitType}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-sky-100">
                    {token.status === 'CALLED' && (
                      <button
                        onClick={() =>
                          handleStatusUpdate(token._id, 'IN_CONSULTATION')
                        }
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Consultation
                      </button>
                    )}

                    <button
                      onClick={() => handleStatusUpdate(token._id, 'COMPLETED')}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>

                    {token.status === 'CALLED' && (
                      <button
                        onClick={() => handleStatusUpdate(token._id, 'NO_SHOW')}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-all"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        No Show
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Priority-Sorted Waiting Queue */}
        <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-slate-100 text-slate-700">
                <Users className="w-4 h-4 stroke-[2.2]" />
              </span>
              <div>
                <h2 className="font-bold text-slate-900 tracking-tight">
                  Waiting Queue (Priority-Ordered Live Queue)
                </h2>
                <p className="text-[11px] text-slate-400 font-medium">
                  Dispatch sequence: Emergency (P1) → Urgent (P2) → Normal FIFO
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
              {waitingQueue.length} waiting
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs font-semibold text-slate-400">
              Synchronizing queue state...
            </div>
          ) : waitingQueue.length === 0 ? (
            <div className="p-12 text-center text-xs font-medium text-slate-400">
              No patients waiting in this department right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Pos</th>
                    <th className="px-6 py-3.5">Token ID</th>
                    <th className="px-6 py-3.5">Patient Details</th>
                    <th className="px-6 py-3.5">Triage</th>
                    <th className="px-6 py-3.5">Visit Type / Triage Note</th>
                    <th className="px-6 py-3.5">Arrival Time</th>
                    <th className="px-6 py-3.5">Dynamic ETA</th>
                    <th className="px-6 py-3.5 text-right">Triage Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waitingQueue.map((token) => (
                    <tr
                      key={token._id}
                      className={`transition-colors ${
                        token.triageLevel === 'EMERGENCY'
                          ? 'bg-rose-50/70 hover:bg-rose-50'
                          : token.triageLevel === 'URGENT'
                          ? 'bg-amber-50/60 hover:bg-amber-50'
                          : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="px-6 py-4 font-mono font-bold text-slate-700">
                        #{token.position}
                      </td>
                      <td className="px-6 py-4 font-mono font-black text-slate-900">
                        {token.tokenNumber}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900">
                          {token.patientId?.name || 'Patient'}
                        </div>
                        <div className="text-xs text-slate-400 font-medium">
                          {token.patientId?.phone || token.patientId?.email}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <TriageBadge level={token.triageLevel} />
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        <p className="text-xs font-semibold text-slate-800">
                          {token.visitType || 'Walk-in'}
                        </p>
                        {token.triageNotes && (
                          <p className="text-xs text-amber-700 font-medium mt-0.5 truncate">
                            {token.triageNotes}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-slate-500">
                        {formatTime(token.issuedAt)}
                      </td>
                      <td className="px-6 py-4 text-sky-700 font-bold text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/80">
                          <Clock className="w-3.5 h-3.5" />
                          {formatWaitTime(token.estimatedWaitMinutes)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setTriageTarget(token)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50/90 hover:bg-amber-100 text-amber-900 text-xs font-bold transition-all shadow-2xs"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 stroke-[2.4]" />
                          Triage Escalation
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <TriageModal
        token={triageTarget}
        onClose={() => setTriageTarget(null)}
        onSave={handleSaveTriage}
        saving={actionLoading}
      />
    </div>
  );
}
