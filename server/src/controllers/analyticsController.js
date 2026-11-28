const Department = require('../models/Department');
const { QueueToken } = require('../models/QueueToken');
const { getTodayDateString } = require('../services/queueService');
const {
  predictWaitingTime,
  assessDepartmentCongestion,
} = require('../services/predictionService');

const buildDateFilter = (range) => {
  const today = new Date();
  if (range === 'today') {
    return { queueDate: getTodayDateString(today) };
  }
  if (range === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { queueDate: { $gte: getTodayDateString(start) } };
  }
  return {};
};

/**
 * GET /api/analytics/dashboard?range=today|7d|all
 * Aggregated hospital operations KPIs and chart datasets for Admin.
 */
const getDashboardAnalytics = async (req, res, next) => {
  try {
    const range = req.query.range || 'today';
    const matchFilter = buildDateFilter(range);
    const todayStr = getTodayDateString();

    const [departments, tokens] = await Promise.all([
      Department.find({ isActive: true }).sort({ name: 1 }).lean(),
      QueueToken.find(matchFilter).lean(),
    ]);

    // 1. Overview KPIs
    const totalPatients = tokens.length;
    const waitingNow = tokens.filter(
      (t) => t.queueDate === todayStr && t.status === 'WAITING'
    ).length;
    const inConsultationNow = tokens.filter(
      (t) =>
        t.queueDate === todayStr &&
        (t.status === 'CALLED' || t.status === 'IN_CONSULTATION')
    ).length;
    const completedCount = tokens.filter((t) => t.status === 'COMPLETED').length;

    const waitTimes = tokens
      .map((t) => t.waitTimeMinutes)
      .filter((w) => typeof w === 'number' && w >= 0);
    const avgWaitTimeMinutes =
      waitTimes.length > 0
        ? Math.round(
            (waitTimes.reduce((acc, val) => acc + val, 0) / waitTimes.length) *
              10
          ) / 10
        : 0;

    const consultDurations = tokens
      .map((t) => t.consultationDurationMinutes)
      .filter((d) => typeof d === 'number' && d > 0);
    const avgConsultationMinutes =
      consultDurations.length > 0
        ? Math.round(
            (consultDurations.reduce((acc, val) => acc + val, 0) /
              consultDurations.length) *
              10
          ) / 10
        : 0;

    // 2. Department-wise breakdown
    const deptBucket = {};
    for (const dept of departments) {
      deptBucket[String(dept._id)] = {
        departmentId: String(dept._id),
        departmentName: dept.name,
        code: dept.code,
        totalPatients: 0,
        waitingCount: 0,
        completedCount: 0,
        waitSamples: [],
      };
    }

    // 3. Peak-hour distribution (07:00 to 21:00 or all 24 hours)
    const hourCounts = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      count: 0,
    }));

    // 4. Status & Triage breakdowns
    const statusFlow = {
      WAITING: 0,
      CALLED: 0,
      IN_CONSULTATION: 0,
      COMPLETED: 0,
      NO_SHOW: 0,
      CANCELLED: 0,
    };

    const triageBreakdown = {
      NORMAL: 0,
      URGENT: 0,
      EMERGENCY: 0,
    };

    for (const token of tokens) {
      const deptKey = String(token.departmentId);
      if (deptBucket[deptKey]) {
        deptBucket[deptKey].totalPatients += 1;
        if (token.queueDate === todayStr && token.status === 'WAITING') {
          deptBucket[deptKey].waitingCount += 1;
        }
        if (token.status === 'COMPLETED') {
          deptBucket[deptKey].completedCount += 1;
        }
        if (typeof token.waitTimeMinutes === 'number') {
          deptBucket[deptKey].waitSamples.push(token.waitTimeMinutes);
        }
      }

      if (token.issuedAt) {
        const hour = new Date(token.issuedAt).getHours();
        if (hourCounts[hour]) {
          hourCounts[hour].count += 1;
        }
      }

      if (statusFlow[token.status] !== undefined) {
        statusFlow[token.status] += 1;
      }

      if (triageBreakdown[token.triageLevel] !== undefined) {
        triageBreakdown[token.triageLevel] += 1;
      }
    }

    const departmentStats = Object.values(deptBucket).map((entry) => {
      const avgWait =
        entry.waitSamples.length > 0
          ? Math.round(
              (entry.waitSamples.reduce((a, b) => a + b, 0) /
                entry.waitSamples.length) *
                10
            ) / 10
          : 0;

      const deptMeta = departments.find((d) => String(d._id) === entry.departmentId) || {};
      const congestion = assessDepartmentCongestion({
        waitingCount: entry.waitingCount,
        activeCounters: deptMeta.activeCounters || 1,
        isDoctorAvailable: deptMeta.isDoctorAvailable !== false,
        estimatedWaitMinutes: avgWait,
      });

      return {
        departmentId: entry.departmentId,
        departmentName: entry.departmentName,
        code: entry.code,
        totalPatients: entry.totalPatients,
        waitingCount: entry.waitingCount,
        completedCount: entry.completedCount,
        activeCounters: deptMeta.activeCounters || 1,
        isDoctorAvailable: deptMeta.isDoctorAvailable !== false,
        avgWaitTimeMinutes: avgWait,
        congestion,
      };
    });

    // Trim leading/trailing empty night hours while keeping standard clinic window 08:00-20:00
    const peakHours = hourCounts.filter(
      (h) => (h.hour >= 8 && h.hour <= 20) || h.count > 0
    );

    const peakHourEntry = peakHours.reduce(
      (max, curr) => (curr.count > max.count ? curr : max),
      { label: '--', count: 0 }
    );

    res.json({
      range,
      overview: {
        totalPatients,
        waitingNow,
        inConsultationNow,
        completedCount,
        avgWaitTimeMinutes,
        avgConsultationMinutes,
        peakHour: peakHourEntry.count > 0 ? peakHourEntry.label : 'N/A',
      },
      departmentStats,
      peakHours,
      statusFlow,
      triageBreakdown,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboardAnalytics };
