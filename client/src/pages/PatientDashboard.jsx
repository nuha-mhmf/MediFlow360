import { useCallback, useEffect, useState } from 'react';
import { Building2, Clock, History, MapPin, PlusCircle, Users } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/common/Navbar';
import { StatusBadge, TriageBadge } from '../components/common/StatusBadge';
import DigitalTokenCard from '../components/patient/DigitalTokenCard';
import NotificationBell from '../components/patient/NotificationBell';
import { formatDate, formatTime, formatWaitTime } from '../utils/formatters';

export default function PatientDashboard() {
  const { socket } = useSocket();

  const [departments, setDepartments] = useState([]);
  const [activeToken, setActiveToken] = useState(null);
  const [history, setHistory] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [visitType, setVisitType] = useState('Walk-in');
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = useCallback(async () => {
    try {
      const [deptRes, tokenRes, notifRes] = await Promise.all([
        api.get('/departments'),
        api.get('/queue/my-tokens'),
        api.get('/notifications'),
      ]);
      setDepartments(deptRes.data.departments || []);
      setActiveToken(tokenRes.data.activeToken || null);
      setHistory(tokenRes.data.history || []);
      setNotifications(notifRes.data.notifications || []);
      setUnreadCount(notifRes.data.unreadCount || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Subscribe to department room when patient holds an active token
  useEffect(() => {
    if (!socket) return;
    const deptId = activeToken?.departmentId?._id;
    if (deptId) {
      socket.emit('join:department', deptId);
    }

    const handleRefresh = () => {
      fetchAll();
    };

    socket.on('queue:updated', handleRefresh);
    socket.on('token:updated', handleRefresh);
    socket.on('token:called', handleRefresh);
    socket.on('notification:new', handleRefresh);

    return () => {
      if (deptId) socket.emit('leave:department', deptId);
      socket.off('queue:updated', handleRefresh);
      socket.off('token:updated', handleRefresh);
      socket.off('token:called', handleRefresh);
      socket.off('notification:new', handleRefresh);
    };
  }, [socket, activeToken?.departmentId?._id, fetchAll]);

  const handleIssueToken = async (e) => {
    e.preventDefault();
    if (!selectedDeptId) return;
    setError('');
    setIssuing(true);
    try {
      await api.post('/queue/tokens', {
        departmentId: selectedDeptId,
        visitType,
      });
      setVisitType('Walk-in');
      setSelectedDeptId('');
      await fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not issue digital token');
    } finally {
      setIssuing(false);
    }
  };

  const handleCancelToken = async (tokenId) => {
    setError('');
    setCancelling(true);
    try {
      await api.patch(`/queue/tokens/${tokenId}/cancel`);
      await fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel token');
    } finally {
      setCancelling(false);
    }
  };

  const handleMarkRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        rightSlot={
          <NotificationBell
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
          />
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            Loading your queue status...
          </div>
        ) : (
          <>
            {/* Active Token or Department Selection */}
            {activeToken ? (
              <DigitalTokenCard
                token={activeToken}
                onCancel={handleCancelToken}
                cancelling={cancelling}
              />
            ) : (
              <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    Select a Hospital Department
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Choose a department below to receive a real-time digital queue token and estimated wait time.
                  </p>
                </div>

                <form onSubmit={handleIssueToken} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {departments.map((dept) => {
                      const isSelected = selectedDeptId === dept._id;
                      return (
                        <button
                          key={dept._id}
                          type="button"
                          onClick={() => setSelectedDeptId(dept._id)}
                          className={`text-left p-4 rounded-xl border transition-all ${
                            isSelected
                              ? 'border-sky-600 bg-sky-50/70 ring-2 ring-sky-200'
                              : 'border-slate-200 hover:border-sky-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="p-2 rounded-lg bg-sky-100 text-sky-700">
                                <Building2 className="w-4 h-4" />
                              </span>
                              <div>
                                <h3 className="font-semibold text-slate-900 text-sm">
                                  {dept.name}
                                </h3>
                                <span className="text-xs font-mono text-slate-400">
                                  Code: {dept.code}
                                </span>
                              </div>
                            </div>
                          </div>

                          <p className="text-xs text-slate-500 mt-2.5 line-clamp-2">
                            {dept.description}
                          </p>

                          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {dept.waitingCount} waiting
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                dept.isDoctorAvailable === false
                                  ? 'text-rose-600'
                                  : 'text-sky-700'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              {dept.isDoctorAvailable === false
                                ? 'Doctor Away'
                                : `~${dept.estimatedWaitMinutes ?? 0} min`}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {dept.location}
                            </span>
                            {dept.congestion && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  dept.congestion.level === 'HIGH' || dept.congestion.level === 'CRITICAL'
                                    ? 'bg-rose-100 text-rose-700'
                                    : dept.congestion.level === 'MODERATE'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {dept.congestion.label}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Visit Type
                      </label>
                      <select
                        value={visitType}
                        onChange={(e) => setVisitType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="Walk-in">Walk-in Consultation</option>
                        <option value="Scheduled">Scheduled Appointment</option>
                        <option value="Follow-up">Follow-up Visit</option>
                        <option value="Referral">Department Referral</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={!selectedDeptId || issuing}
                      className="w-full py-2.5 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                      <PlusCircle className="w-4 h-4" />
                      {issuing ? 'Generating Token...' : 'Get Digital Queue Token'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Recent Visit History */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <History className="w-4 h-4 text-slate-500" />
                <h3 className="font-semibold text-slate-900">Recent Visits & Tokens</h3>
              </div>

              {history.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No past queue tokens found yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-6 py-3">Token</th>
                        <th className="px-6 py-3">Department</th>
                        <th className="px-6 py-3">Date & Time</th>
                        <th className="px-6 py-3">Triage</th>
                        <th className="px-6 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5 font-semibold text-slate-900">
                            {item.tokenNumber}
                          </td>
                          <td className="px-6 py-3.5 text-slate-700">
                            {item.departmentId?.name || '--'}
                          </td>
                          <td className="px-6 py-3.5 text-slate-500">
                            {formatDate(item.issuedAt)} · {formatTime(item.issuedAt)}
                          </td>
                          <td className="px-6 py-3.5">
                            <TriageBadge level={item.triageLevel} />
                          </td>
                          <td className="px-6 py-3.5">
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
