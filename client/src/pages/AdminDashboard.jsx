import { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Activity,
  BarChart3,
  Building2,
  Clock,
  Flame,
  Hourglass,
  Plus,
  Users,
} from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/common/Navbar';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
);

const RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 Days' },
  { value: 'all', label: 'All Records' },
];

export default function AdminDashboard() {
  const { socket } = useSocket();
  const [range, setRange] = useState('today');
  const [data, setData] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [newDept, setNewDept] = useState({
    name: '',
    code: '',
    location: '',
    activeCounters: 1,
    avgConsultationMinutes: 10,
  });
  const [deptSaving, setDeptSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    try {
      const [analyticsRes, deptRes] = await Promise.all([
        api.get(`/analytics/dashboard?range=${range}`),
        api.get('/departments?includeInactive=true'),
      ]);
      setData(analyticsRes.data);
      setDepartments(deptRes.data.departments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [range]);

  const handleAdjustCounters = async (dept, delta) => {
    const nextCounters = Math.max(1, (dept.activeCounters || 1) + delta);
    try {
      await api.patch(`/departments/${dept._id}`, { activeCounters: nextCounters });
      await fetchAnalytics();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update department counters');
    }
  };

  const handleToggleDoctorAvailability = async (dept) => {
    try {
      await api.patch(`/departments/${dept._id}`, {
        isDoctorAvailable: dept.isDoctorAvailable === false,
      });
      await fetchAnalytics();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle doctor availability');
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setError('');
    setDeptSaving(true);
    try {
      await api.post('/departments', newDept);
      setNewDept({
        name: '',
        code: '',
        location: '',
        activeCounters: 1,
        avgConsultationMinutes: 10,
      });
      await fetchAnalytics();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create department');
    } finally {
      setDeptSaving(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('join:admin');
    const handleUpdate = () => fetchAnalytics();
    socket.on('analytics:updated', handleUpdate);
    return () => {
      socket.emit('leave:admin');
      socket.off('analytics:updated', handleUpdate);
    };
  }, [socket, fetchAnalytics]);

  const overview = data?.overview || {};
  const deptStats = data?.departmentStats || [];
  const peakHours = data?.peakHours || [];
  const statusFlow = data?.statusFlow || {};

  // Chart 1: Department-wise Patient Count
  const deptVolumeChart = {
    labels: deptStats.map((d) => d.departmentName),
    datasets: [
      {
        label: 'Total Patients',
        data: deptStats.map((d) => d.totalPatients),
        backgroundColor: 'rgba(2, 132, 199, 0.8)',
        borderRadius: 8,
      },
      {
        label: 'Currently Waiting',
        data: deptStats.map((d) => d.waitingCount),
        backgroundColor: 'rgba(245, 158, 11, 0.85)',
        borderRadius: 8,
      },
    ],
  };

  // Chart 2: Average Waiting Time per Department
  const avgWaitChart = {
    labels: deptStats.map((d) => d.departmentName),
    datasets: [
      {
        label: 'Avg Wait Time (mins)',
        data: deptStats.map((d) => d.avgWaitTimeMinutes),
        backgroundColor: [
          'rgba(14, 165, 233, 0.85)',
          'rgba(99, 102, 241, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(249, 115, 22, 0.85)',
          'rgba(239, 68, 68, 0.85)',
        ],
        borderRadius: 8,
      },
    ],
  };

  // Chart 3: Peak-Hour Statistics
  const peakHourChart = {
    labels: peakHours.map((h) => h.label),
    datasets: [
      {
        label: 'Patient Arrivals',
        data: peakHours.map((h) => h.count),
        borderColor: 'rgb(2, 132, 199)',
        backgroundColor: 'rgba(2, 132, 199, 0.15)',
        fill: true,
        tension: 0.35,
        pointRadius: 4,
      },
    ],
  };

  // Chart 4: Patient Flow Status Breakdown
  const flowDoughnutChart = {
    labels: ['Completed', 'Waiting', 'Called / In Consultation', 'Cancelled / No Show'],
    datasets: [
      {
        data: [
          statusFlow.COMPLETED || 0,
          statusFlow.WAITING || 0,
          (statusFlow.CALLED || 0) + (statusFlow.IN_CONSULTATION || 0),
          (statusFlow.CANCELLED || 0) + (statusFlow.NO_SHOW || 0),
        ],
        backgroundColor: ['#10b981', '#f59e0b', '#0284c7', '#94a3b8'],
        borderWidth: 0,
      },
    ],
  };

  const commonBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  return (
    <div className="min-h-screen bg-slate-50/60 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Executive Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Hospital Command & Flow Analytics
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 uppercase tracking-wider font-mono">
                Executive Portal
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
              Real-time patient throughput, department congestion telemetry, and capacity scaling
            </p>
          </div>

          <div className="inline-flex rounded-2xl bg-white border border-slate-200/90 p-1 shadow-card">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  range === opt.value
                    ? 'bg-gradient-to-r from-sky-600 to-cyan-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-16 text-center text-slate-500 shadow-xs">
            <div className="w-8 h-8 border-3 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <span className="text-sm font-semibold">Aggregating hospital operations metrics...</span>
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <span>Total Patients</span>
                  <span className="p-2 rounded-xl bg-sky-50 text-sky-600">
                    <Users className="w-4 h-4 stroke-[2.2]" />
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-slate-900 mt-3">
                  {overview.totalPatients ?? 0}
                </p>
                <div className="text-[11px] text-slate-400 mt-1 font-medium">Logged admissions</div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <span>Waiting Now</span>
                  <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                    <Hourglass className="w-4 h-4 stroke-[2.2]" />
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-amber-600 mt-3">
                  {overview.waitingNow ?? 0}
                </p>
                <div className="text-[11px] text-slate-400 mt-1 font-medium">Active queue depth</div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <span>In Consultation</span>
                  <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                    <Activity className="w-4 h-4 stroke-[2.2]" />
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-indigo-600 mt-3">
                  {overview.inConsultationNow ?? 0}
                </p>
                <div className="text-[11px] text-slate-400 mt-1 font-medium">At physician desks</div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <span>Avg Waiting Time</span>
                  <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                    <Clock className="w-4 h-4 stroke-[2.2]" />
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-emerald-700 mt-3">
                  {overview.avgWaitTimeMinutes ?? 0}{' '}
                  <span className="text-sm font-semibold text-slate-400 font-sans">min</span>
                </p>
                <div className="text-[11px] text-slate-400 mt-1 font-medium">From token to call</div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <span>Peak Congestion</span>
                  <span className="p-2 rounded-xl bg-rose-50 text-rose-600">
                    <Flame className="w-4 h-4 stroke-[2.2]" />
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-slate-900 mt-3">
                  {overview.peakHour || 'N/A'}
                </p>
                <div className="text-[11px] text-slate-400 mt-1 font-medium">Highest volume hour</div>
              </div>
            </section>

            {/* Charts Grid */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-sky-100 text-sky-700">
                      <BarChart3 className="w-4 h-4 stroke-[2.4]" />
                    </span>
                    <h2 className="font-bold text-slate-900 tracking-tight">
                      Department-wise Patient Volume
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">Total vs Waiting</span>
                </div>
                <div className="h-72">
                  <Bar data={deptVolumeChart} options={commonBarOptions} />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                      <Clock className="w-4 h-4 stroke-[2.4]" />
                    </span>
                    <h2 className="font-bold text-slate-900 tracking-tight">
                      Average Waiting Time by Department
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">Minutes per unit</span>
                </div>
                <div className="h-72">
                  <Bar data={avgWaitChart} options={commonBarOptions} />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
                      <Flame className="w-4 h-4 stroke-[2.4]" />
                    </span>
                    <h2 className="font-bold text-slate-900 tracking-tight">
                      Hourly Patient Flow Trend
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">Intra-day arrivals</span>
                </div>
                <div className="h-72">
                  <Line data={peakHourChart} options={commonBarOptions} />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                      <Activity className="w-4 h-4 stroke-[2.4]" />
                    </span>
                    <h2 className="font-bold text-slate-900 tracking-tight">
                      Patient Consultation Lifecycle Distribution
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">Status ratio</span>
                </div>
                <div className="h-72 flex items-center justify-center">
                  <Doughnut
                    data={flowDoughnutChart}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom' } },
                    }}
                  />
                </div>
              </div>
            </section>

            {/* Department Summary Table */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-900">
                  Department Performance Breakdown
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Department</th>
                      <th className="px-6 py-3">Code</th>
                      <th className="px-6 py-3">Total Patients</th>
                      <th className="px-6 py-3">Currently Waiting</th>
                      <th className="px-6 py-3">Completed</th>
                      <th className="px-6 py-3">Avg Wait Time</th>
                      <th className="px-6 py-3">Doctor Status</th>
                      <th className="px-6 py-3">Congestion Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deptStats.map((d) => (
                      <tr key={d.departmentId} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {d.departmentName}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs text-slate-500">
                          {d.code}
                        </td>
                        <td className="px-6 py-3.5 font-medium">{d.totalPatients}</td>
                        <td className="px-6 py-3.5 text-amber-700 font-semibold">
                          {d.waitingCount}
                        </td>
                        <td className="px-6 py-3.5 text-emerald-700 font-semibold">
                          {d.completedCount}
                        </td>
                        <td className="px-6 py-3.5 text-slate-700">
                          {d.avgWaitTimeMinutes} min
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold ${
                              d.isDoctorAvailable !== false
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                d.isDoctorAvailable !== false ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            {d.isDoctorAvailable !== false ? 'Available' : 'Away'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          {d.congestion ? (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                d.congestion.level === 'HIGH' || d.congestion.level === 'CRITICAL'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : d.congestion.level === 'MODERATE'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {d.congestion.label}
                            </span>
                          ) : (
                            '--'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Department Management */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sky-600" />
                <h3 className="font-semibold text-slate-900">
                  Department Capacity & Management
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {departments.map((dept) => (
                  <div
                    key={dept._id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 text-sm">
                          {dept.name}
                        </span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                          {dept.code}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{dept.location}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleDoctorAvailability(dept)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border ${
                          dept.isDoctorAvailable !== false
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                        title="Click to toggle doctor on/off duty"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            dept.isDoctorAvailable !== false ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        {dept.isDoctorAvailable !== false ? 'Dr. Available' : 'Dr. Away'}
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-600">Counters:</span>
                        <button
                          type="button"
                          onClick={() => handleAdjustCounters(dept, -1)}
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold"
                        >
                          -
                        </button>
                        <span className="font-bold text-slate-900">
                          {dept.activeCounters}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustCounters(dept, 1)}
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreateDepartment}
                className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Department Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newDept.name}
                    onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                    placeholder="Dermatology"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={newDept.code}
                    onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                    placeholder="DERM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={newDept.location}
                    onChange={(e) =>
                      setNewDept({ ...newDept, location: e.target.value })
                    }
                    placeholder="Block B, Floor 1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Counters
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newDept.activeCounters}
                    onChange={(e) =>
                      setNewDept({
                        ...newDept,
                        activeCounters: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={deptSaving}
                  className="py-2 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {deptSaving ? 'Adding...' : 'Add Department'}
                </button>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}