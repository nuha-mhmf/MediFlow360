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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Top Controls */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Active Department
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Room / Counter
              </label>
              <input
                type="text"
                value={counterNumber}
                onChange={(e) => setCounterNumber(e.target.value)}
                className="w-32 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">Waiting:</span>{' '}
                <strong className="text-slate-900 text-sm">
                  {stats.waitingCount ?? 0}
                </strong>
              </div>
              <div className="h-4 w-px bg-slate-200" />
              <div>
                <span className="text-slate-500">Completed Today:</span>{' '}
                <strong className="text-emerald-700 text-sm">
                  {stats.completedTodayCount ?? 0}
                </strong>
              </div>
            </div>

            <button
              onClick={handleCallNext}
              disabled={actionLoading || waitingQueue.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              <Megaphone className="w-4 h-4" />
              Call Next Patient
            </button>
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Now Serving / Active Consultations */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Stethoscope className="w-5 h-5 text-sky-600" />
            <h2 className="font-semibold text-slate-900">
              Currently Called & In Consultation
            </h2>
          </div>

          {nowServing.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-sm text-slate-500">
              No patient currently called or in consultation. Click{' '}
              <strong>Call Next Patient</strong> to bring in the highest-priority patient.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {nowServing.map((token) => (
                <div
                  key={token._id}
                  className="p-4 rounded-xl border border-sky-200 bg-sky-50/40 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-extrabold text-slate-900">
                          {token.tokenNumber}
                        </span>
                        <StatusBadge status={token.status} />
                        <TriageBadge level={token.triageLevel} />
                      </div>
                      <p className="text-sm font-semibold text-slate-800 mt-1">
                        {token.patientId?.name || 'Patient'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {token.counterNumber || 'Counter 1'} · Called at{' '}
                        {formatTime(token.calledAt)}
                      </p>
                      {token.visitType && (
                        <p className="text-xs text-slate-600 mt-1.5">
                          Visit Type: {token.visitType}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {token.status === 'CALLED' && (
                      <button
                        onClick={() =>
                          handleStatusUpdate(token._id, 'IN_CONSULTATION')
                        }
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Consultation
                      </button>
                    )}

                    <button
                      onClick={() => handleStatusUpdate(token._id, 'COMPLETED')}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>

                    {token.status === 'CALLED' && (
                      <button
                        onClick={() => handleStatusUpdate(token._id, 'NO_SHOW')}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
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
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-slate-500" />
              <h2 className="font-semibold text-slate-900">
                Waiting Queue (Sorted by Hospital Triage Priority)
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Order: Emergency → Urgent → Normal (FIFO)
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading department queue...
            </div>
          ) : waitingQueue.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No patients waiting in this department right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Pos</th>
                    <th className="px-6 py-3">Token</th>
                    <th className="px-6 py-3">Patient</th>
                    <th className="px-6 py-3">Triage</th>
                    <th className="px-6 py-3">Visit Type / Triage Note</th>
                    <th className="px-6 py-3">Issued</th>
                    <th className="px-6 py-3">Est. Wait</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waitingQueue.map((token) => (
                    <tr
                      key={token._id}
                      className={
                        token.triageLevel === 'EMERGENCY'
                          ? 'bg-red-50/50'
                          : token.triageLevel === 'URGENT'
                          ? 'bg-orange-50/40'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-6 py-3.5 font-bold text-slate-700">
                        #{token.position}
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-900">
                        {token.tokenNumber}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">
                          {token.patientId?.name || 'Patient'}
                        </div>
                        <div className="text-xs text-slate-400">
                          {token.patientId?.phone || token.patientId?.email}
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <TriageBadge level={token.triageLevel} />
                      </td>
                      <td className="px-6 py-3.5 max-w-xs">
                        <p className="text-xs text-slate-700 truncate">
                          {token.visitType || 'Walk-in'}
                        </p>
                        {token.triageNotes && (
                          <p className="text-xs text-amber-700 mt-0.5 truncate">
                            {token.triageNotes}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">
                        {formatTime(token.issuedAt)}
                      </td>
                      <td className="px-6 py-3.5 text-sky-700 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatWaitTime(token.estimatedWaitMinutes)}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => setTriageTarget(token)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Triage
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
