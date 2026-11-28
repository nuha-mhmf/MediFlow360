const Department = require('../models/Department');
const { QueueToken } = require('../models/QueueToken');
const Notification = require('../models/Notification');
const {
  emitToDepartment,
  emitToUser,
  emitToAdmin,
} = require('./socketService');
const {
  predictWaitingTime,
  assessDepartmentCongestion,
} = require('./predictionService');

/**
 * Returns local calendar date as YYYY-MM-DD.
 */
const getTodayDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Atomically allocate the next daily sequence number for a department.
 */
const allocateNextTokenNumber = async (departmentId, queueDate) => {
  await Department.findOneAndUpdate(
    { _id: departmentId, lastCounterDate: { $ne: queueDate } },
    { $set: { dailyTokenCounter: 0, lastCounterDate: queueDate } }
  );

  const dept = await Department.findByIdAndUpdate(
    departmentId,
    { $inc: { dailyTokenCounter: 1 } },
    { new: true }
  );

  if (!dept) {
    const err = new Error('Department not found');
    err.statusCode = 404;
    throw err;
  }

  const sequenceNumber = dept.dailyTokenCounter;
  const padded = String(sequenceNumber).padStart(3, '0');
  return {
    department: dept,
    sequenceNumber,
    tokenNumber: `${dept.code}-${padded}`,
  };
};

/**
 * Compute estimated wait time and prediction metrics based on queue position,
 * active counters, doctor availability, and average consultation duration.
 */
const calculateEstimatedWaitMinutes = (
  position,
  activeServingCount,
  department,
  triagePriorityScore = 1
) => {
  const prediction = predictWaitingTime({
    patientsAhead: Math.max(0, position - 1),
    activeServingCount,
    avgConsultationMinutes: department?.avgConsultationMinutes || 10,
    activeCounters: department?.activeCounters || 1,
    isDoctorAvailable: department?.isDoctorAvailable !== false,
    triagePriorityScore,
  });

  return prediction.estimatedMinutes ?? 0;
};

/**
 * Persist a notification and push it in real time to the target user.
 */
const createAndEmitNotification = async ({
  userId,
  tokenId = null,
  title,
  message,
  type,
}) => {
  const notification = await Notification.create({
    userId,
    tokenId,
    title,
    message,
    type,
  });

  emitToUser(String(userId), 'notification:new', { notification });
  return notification;
};

/**
 * Fetch sorted queue state for a department on a given date with live ETA annotations.
 */
const getDepartmentQueueState = async (departmentId, queueDate = getTodayDateString()) => {
  const department = await Department.findById(departmentId).lean();
  if (!department) {
    const err = new Error('Department not found');
    err.statusCode = 404;
    throw err;
  }

  const [waitingRaw, servingRaw, completedTodayCount] = await Promise.all([
    QueueToken.find({
      departmentId,
      queueDate,
      status: 'WAITING',
    })
      .sort({ priorityScore: -1, sequenceNumber: 1 })
      .populate('patientId', 'name email phone')
      .lean(),
    QueueToken.find({
      departmentId,
      queueDate,
      status: { $in: ['CALLED', 'IN_CONSULTATION'] },
    })
      .sort({ calledAt: -1 })
      .populate('patientId', 'name email phone')
      .populate('handledByStaffId', 'name')
      .lean(),
    QueueToken.countDocuments({
      departmentId,
      queueDate,
      status: 'COMPLETED',
    }),
  ]);

  const activeServingCount = servingRaw.length;

  const waitingQueue = waitingRaw.map((token, index) => {
    const position = index + 1;
    const prediction = predictWaitingTime({
      patientsAhead: index,
      activeServingCount,
      avgConsultationMinutes: department.avgConsultationMinutes,
      activeCounters: department.activeCounters,
      isDoctorAvailable: department.isDoctorAvailable !== false,
      triagePriorityScore: token.priorityScore || 1,
    });

    return {
      ...token,
      position,
      patientsAhead: index,
      estimatedWaitMinutes: prediction.estimatedMinutes,
      predictionDetails: prediction,
    };
  });

  const nextPrediction = predictWaitingTime({
    patientsAhead: waitingQueue.length,
    activeServingCount,
    avgConsultationMinutes: department.avgConsultationMinutes,
    activeCounters: department.activeCounters,
    isDoctorAvailable: department.isDoctorAvailable !== false,
  });

  const congestion = assessDepartmentCongestion({
    waitingCount: waitingQueue.length,
    activeCounters: department.activeCounters,
    isDoctorAvailable: department.isDoctorAvailable !== false,
    estimatedWaitMinutes: nextPrediction.estimatedMinutes,
  });

  return {
    department,
    waitingQueue,
    nowServing: servingRaw,
    congestion,
    stats: {
      waitingCount: waitingQueue.length,
      servingCount: activeServingCount,
      completedTodayCount,
      nextEstimatedWaitMinutes: nextPrediction.estimatedMinutes,
      isDoctorAvailable: department.isDoctorAvailable !== false,
      congestion,
    },
  };
};

/**
 * Recalculate rolling average consultation duration for a department from recent completed tokens.
 */
const refreshDepartmentAvgDuration = async (departmentId) => {
  const recentCompleted = await QueueToken.find({
    departmentId,
    status: 'COMPLETED',
    consultationDurationMinutes: { $gt: 0 },
  })
    .sort({ completedAt: -1 })
    .limit(20)
    .select('consultationDurationMinutes')
    .lean();

  if (recentCompleted.length === 0) return;

  const total = recentCompleted.reduce(
    (sum, item) => sum + item.consultationDurationMinutes,
    0
  );
  const avg = Math.max(3, Math.round(total / recentCompleted.length));
  await Department.findByIdAndUpdate(departmentId, {
    avgConsultationMinutes: avg,
  });
};

/**
 * Notify top-2 waiting patients if they haven't received a NEAR_TURN alert yet,
 * and broadcast updated queue state to department subscribers and admin dashboard.
 */
const broadcastQueueAndNearTurnAlerts = async (
  departmentId,
  queueDate = getTodayDateString()
) => {
  const state = await getDepartmentQueueState(departmentId, queueDate);

  // Send near-turn alerts for patients at positions 1 and 2
  const nearTurnCandidates = state.waitingQueue.slice(0, 2);
  for (const token of nearTurnCandidates) {
    const patientUserId = token.patientId?._id || token.patientId;
    if (!patientUserId) continue;

    const alreadyNotified = await Notification.exists({
      tokenId: token._id,
      type: 'NEAR_TURN',
    });

    if (!alreadyNotified) {
      await createAndEmitNotification({
        userId: patientUserId,
        tokenId: token._id,
        title: 'Almost Your Turn!',
        message: `Token ${token.tokenNumber} is #${token.position} in ${state.department.name}. Please stay near the waiting area.`,
        type: 'NEAR_TURN',
      });
    }
  }

  emitToDepartment(String(departmentId), 'queue:updated', state);

  // Push individualized position updates to waiting patients
  for (const token of state.waitingQueue) {
    const patientUserId = token.patientId?._id || token.patientId;
    if (patientUserId) {
      emitToUser(String(patientUserId), 'token:updated', {
        tokenId: token._id,
        position: token.position,
        patientsAhead: token.patientsAhead,
        estimatedWaitMinutes: token.estimatedWaitMinutes,
        predictionDetails: token.predictionDetails,
        status: token.status,
        triageLevel: token.triageLevel,
      });
    }
  }

  emitToAdmin('analytics:updated', {
    departmentId: String(departmentId),
    timestamp: new Date().toISOString(),
  });

  return state;
};

module.exports = {
  getTodayDateString,
  allocateNextTokenNumber,
  calculateEstimatedWaitMinutes,
  createAndEmitNotification,
  getDepartmentQueueState,
  refreshDepartmentAvgDuration,
  broadcastQueueAndNearTurnAlerts,
};
