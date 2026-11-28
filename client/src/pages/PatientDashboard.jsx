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
    <div className="min-h-screen bg-slate-50/60 pb-12">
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
        {/* Patient Status Overview Hero Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Outpatient Queue & Triage Desk
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Live wait-time predictions, real-time desk calls, and department routing
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Dynamic ETA Engine Active
            </span>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200/90 text-sm font-semibold text-rose-700 flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-16 text-center text-slate-500 shadow-xs">
            <div className="w-8 h-8 border-3 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <span className="text-sm font-semibold">Synchronizing with hospital queue service...</span>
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
              <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                    Select a Hospital Department
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Select your consultation unit below. The system automatically issues a position-verified digital queue token with estimated waiting times.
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
                          className={`text-left p-5 rounded-2xl border transition-all text-slate-900 relative ${
                            isSelected
                              ? 'border-sky-600 bg-sky-50/60 ring-2 ring-sky-300 shadow-md shadow-sky-500/10'
                              : 'border-slate-200/90 hover:border-sky-300 hover:bg-slate-50/80 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="p-2.5 rounded-xl bg-gradient-to-tr from-sky-100 to-cyan-50 text-sky-700 border border-sky-200/60 shadow-2xs">
                                <Building2 className="w-4 h-4 stroke-[2.2]" />
                              </span>
                              <div>
                                <h3 className="font-bold text-slate-900 text-sm tracking-tight">
                                  {dept.name}
                                </h3>
                                <span className="text-[11px] font-mono text-slate-400 font-semibold">
                                  {dept.code}
                                </span>
                              </div>
                            </div>
                          </div>

                          <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">
                            {dept.description}
                          </p>

                          <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 text-slate-700 font-bold">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {dept.waitingCount} in line
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-bold ${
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
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {dept.location}
                            </span>
                            {dept.congestion && (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  dept.congestion.level === 'HIGH' || dept.congestion.level === 'CRITICAL'
                                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                    : dept.congestion.level === 'MODERATE'
                                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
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

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Consultation Visit Category
                      </label>
                      <select
                        value={visitType}
                        onChange={(e) => setVisitType(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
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
                      className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-600/20 active:scale-[0.99]"
                    >
                      <PlusCircle className="w-4 h-4" />
                      {issuing ? 'Generating Token...' : 'Issue Digital Token'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Recent Visit History */}
            <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-sky-600" />
                  <h3 className="font-bold text-slate-900 tracking-tight">Recent Outpatient History</h3>
                </div>
                <span className="text-xs font-semibold text-slate-400">Past Consultations</span>
              </div>

              {history.length === 0 ? (
                <div className="p-10 text-center text-xs font-medium text-slate-400">
                  No prior consultations recorded for this profile.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 font-bold border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-3.5">Token ID</th>
                        <th className="px-6 py-3.5">Department</th>
                        <th className="px-6 py-3.5">Date & Time</th>
                        <th className="px-6 py-3.5">Triage Level</th>
                        <th className="px-6 py-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-6 py-4 font-mono font-bold text-slate-900">
                            {item.tokenNumber}
                          </td>
                          <td className="px-6 py-4 text-slate-700 font-semibold">
                            {item.departmentId?.name || '--'}
                          </td>
                          <td className="px-6 py-4 text-slate-500 text-xs font-medium">
                            {formatDate(item.issuedAt)} · {formatTime(item.issuedAt)}
                          </td>
                          <td className="px-6 py-4">
                            <TriageBadge level={item.triageLevel} />
                          </td>
                          <td className="px-6 py-4">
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
