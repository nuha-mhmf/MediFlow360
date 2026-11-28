const {
  QueueToken,
  PRIORITY_SCORES,
  TOKEN_STATUSES,
  TRIAGE_LEVELS,
  VISIT_TYPES,
} = require('../models/QueueToken');
const { isValidObjectId } = require('../middleware/validateMiddleware');
const {
  getTodayDateString,
  allocateNextTokenNumber,
  createAndEmitNotification,
  getDepartmentQueueState,
  refreshDepartmentAvgDuration,
  broadcastQueueAndNearTurnAlerts,
} = require('../services/queueService');
const { emitToUser } = require('../services/socketService');

/**
 * Compute live position & ETA for a single token within its department queue.
 */
const resolveTokenLiveMetrics = async (token) => {
  const deptId = token.departmentId?._id || token.departmentId;
  const state = await getDepartmentQueueState(deptId, token.queueDate);

  if (token.status === 'WAITING') {
    const match = state.waitingQueue.find(
      (item) => String(item._id) === String(token._id)
    );
    const position = match ? match.position : 1;
    return {
      position,
      patientsAhead: match?.patientsAhead ?? Math.max(0, position - 1),
      estimatedWaitMinutes: match ? match.estimatedWaitMinutes : 0,
      predictionDetails: match?.predictionDetails || null,
      nowServing: state.nowServing,
      activeCounters: state.department.activeCounters,
      isDoctorAvailable: state.department.isDoctorAvailable !== false,
      avgConsultationMinutes: state.department.avgConsultationMinutes,
      congestion: state.congestion,
    };
  }

  return {
    position: 0,
    patientsAhead: 0,
    estimatedWaitMinutes: 0,
    predictionDetails: null,
    nowServing: state.nowServing,
    activeCounters: state.department.activeCounters,
    isDoctorAvailable: state.department.isDoctorAvailable !== false,
    avgConsultationMinutes: state.department.avgConsultationMinutes,
    congestion: state.congestion,
  };
};

/**
 * POST /api/queue/tokens (Patient)
 * Issue a new digital queue token for the logged-in patient.
 */
const issueToken = async (req, res, next) => {
  try {
    const { departmentId, visitType } = req.body;
    if (!departmentId || !isValidObjectId(departmentId)) {
      return res
        .status(400)
        .json({ message: 'Valid departmentId is required' });
    }

    const chosenVisitType = visitType || 'Walk-in';
    if (!VISIT_TYPES.includes(chosenVisitType)) {
      return res.status(400).json({
        message: `Invalid visitType. Allowed: ${VISIT_TYPES.join(', ')}`,
      });
    }

    const queueDate = getTodayDateString();

    // Enforce one active token across the hospital per day to prevent queue hoarding
    const existingActive = await QueueToken.findOne({
      patientId: req.user._id,
      queueDate,
      status: { $in: ['WAITING', 'CALLED', 'IN_CONSULTATION'] },
    }).populate('departmentId', 'name code');

    if (existingActive) {
      return res.status(409).json({
        message: `You already have an active token (${existingActive.tokenNumber}) in ${existingActive.departmentId?.name || 'a department'}.`,
      });
    }

    const { department, sequenceNumber, tokenNumber } =
      await allocateNextTokenNumber(departmentId, queueDate);

    const token = await QueueToken.create({
      tokenNumber,
      sequenceNumber,
      queueDate,
      patientId: req.user._id,
      departmentId,
      status: 'WAITING',
      triageLevel: 'NORMAL',
      priorityScore: PRIORITY_SCORES.NORMAL,
      visitType: chosenVisitType,
      issuedAt: new Date(),
    });

    await createAndEmitNotification({
      userId: req.user._id,
      tokenId: token._id,
      title: 'Digital Token Issued',
      message: `Your token ${token.tokenNumber} for ${department.name} is confirmed.`,
      type: 'TOKEN_ISSUED',
    });

    const state = await broadcastQueueAndNearTurnAlerts(departmentId, queueDate);
    const enrichedToken = state.waitingQueue.find(
      (item) => String(item._id) === String(token._id)
    );

    res.status(201).json({
      token: {
        ...(enrichedToken || token.toObject()),
        departmentId: department,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/tokens (Staff / Admin)
 * List queue tokens with optional filters (departmentId, status, queueDate, triageLevel).
 */
const getAllTokens = async (req, res, next) => {
  try {
    const { departmentId, status, queueDate, triageLevel, limit } = req.query;
    const filter = {};

    if (departmentId) {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({ message: 'Invalid departmentId filter' });
      }
      filter.departmentId = departmentId;
    }

    if (status) {
      if (!TOKEN_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `Invalid status filter. Allowed: ${TOKEN_STATUSES.join(', ')}`,
        });
      }
      filter.status = status;
    }

    if (triageLevel) {
      if (!TRIAGE_LEVELS.includes(triageLevel)) {
        return res.status(400).json({
          message: `Invalid triageLevel filter. Allowed: ${TRIAGE_LEVELS.join(', ')}`,
        });
      }
      filter.triageLevel = triageLevel;
    }

    if (queueDate) {
      filter.queueDate = queueDate;
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);

    const tokens = await QueueToken.find(filter)
      .sort({ queueDate: -1, priorityScore: -1, sequenceNumber: 1 })
      .limit(parsedLimit)
      .populate('patientId', 'name email phone')
      .populate('departmentId', 'name code location')
      .lean();

    res.json({ count: tokens.length, tokens });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/tokens/:id (Patient own token, Staff, or Admin)
 * Get a single patient token by ID with live queue position & ETA.
 */
const getTokenById = async (req, res, next) => {
  try {
    const token = await QueueToken.findById(req.params.id)
      .populate('patientId', 'name email phone')
      .populate('departmentId', 'name code location activeCounters avgConsultationMinutes')
      .lean();

    if (!token) {
      return res.status(404).json({ message: 'Queue token not found' });
    }

    const ownerId = String(token.patientId?._id || token.patientId);
    if (req.user.role === 'patient' && ownerId !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden: cannot view another patient token' });
    }

    const metrics = await resolveTokenLiveMetrics(token);

    res.json({
      token: {
        ...token,
        position: metrics.position,
        patientsAhead: metrics.patientsAhead,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/tokens/:id/position (Patient own token, Staff, or Admin)
 * Get current queue position and calculated estimated waiting time for a token.
 */
const getTokenPositionAndWait = async (req, res, next) => {
  try {
    const token = await QueueToken.findById(req.params.id)
      .populate('departmentId', 'name code activeCounters avgConsultationMinutes')
      .lean();

    if (!token) {
      return res.status(404).json({ message: 'Queue token not found' });
    }

    const ownerId = String(token.patientId);
    if (req.user.role === 'patient' && ownerId !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden: cannot view another patient token' });
    }

    const metrics = await resolveTokenLiveMetrics(token);

    res.json({
      tokenId: token._id,
      tokenNumber: token.tokenNumber,
      department: token.departmentId,
      status: token.status,
      triageLevel: token.triageLevel,
      ...metrics,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/my-tokens (Patient)
 * Fetch the patient's active token (with live queue position/ETA) and recent history.
 */
const getMyTokens = async (req, res, next) => {
  try {
    const queueDate = getTodayDateString();

    const activeRaw = await QueueToken.findOne({
      patientId: req.user._id,
      queueDate,
      status: { $in: ['WAITING', 'CALLED', 'IN_CONSULTATION'] },
    })
      .populate('departmentId', 'name code location activeCounters avgConsultationMinutes')
      .lean();

    let activeToken = activeRaw;
    if (activeRaw) {
      const metrics = await resolveTokenLiveMetrics(activeRaw);
      activeToken = {
        ...activeRaw,
        position: metrics.position,
        patientsAhead: metrics.patientsAhead,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
        predictionDetails: metrics.predictionDetails,
        isDoctorAvailable: metrics.isDoctorAvailable,
        congestion: metrics.congestion,
        nowServing: metrics.nowServing,
      };
    }

    const history = await QueueToken.find({
      patientId: req.user._id,
      _id: activeRaw ? { $ne: activeRaw._id } : { $exists: true },
    })
      .sort({ issuedAt: -1 })
      .limit(10)
      .populate('departmentId', 'name code')
      .lean();

    res.json({ activeToken, history });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/queue/tokens/:id/cancel (Patient)
 */
const cancelMyToken = async (req, res, next) => {
  try {
    const token = await QueueToken.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });

    if (!token) {
      return res.status(404).json({ message: 'Token not found' });
    }

    if (token.status !== 'WAITING') {
      return res
        .status(400)
        .json({ message: 'Only waiting tokens can be cancelled' });
    }

    token.status = 'CANCELLED';
    await token.save();

    await broadcastQueueAndNearTurnAlerts(token.departmentId, token.queueDate);
    res.json({ token });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/department/:departmentId (Staff / Admin)
 */
const getDepartmentQueue = async (req, res, next) => {
  try {
    const state = await getDepartmentQueueState(req.params.departmentId);
    res.json(state);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/queue/department/:departmentId/call-next (Staff)
 * Atomically picks the highest-priority WAITING patient and transitions to CALLED.
 */
const callNextPatient = async (req, res, next) => {
  try {
    const { departmentId } = req.params;
    const { counterNumber } = req.body;
    const queueDate = getTodayDateString();

    const nextToken = await QueueToken.findOneAndUpdate(
      {
        departmentId,
        queueDate,
        status: 'WAITING',
      },
      {
        $set: {
          status: 'CALLED',
          calledAt: new Date(),
          handledByStaffId: req.user._id,
          counterNumber: counterNumber ? String(counterNumber).trim() : 'Counter 1',
        },
      },
      {
        sort: { priorityScore: -1, sequenceNumber: 1 },
        new: true,
      }
    )
      .populate('patientId', 'name email phone')
      .populate('departmentId', 'name code location');

    if (!nextToken) {
      return res
        .status(404)
        .json({ message: 'No patients currently waiting in this department' });
    }

    const waitMinutes = Math.max(
      0,
      Math.round((nextToken.calledAt - nextToken.issuedAt) / 60000)
    );
    nextToken.waitTimeMinutes = waitMinutes;
    await nextToken.save();

    const patientUserId = nextToken.patientId?._id || nextToken.patientId;
    const roomLabel = nextToken.counterNumber || 'the consultation desk';

    await createAndEmitNotification({
      userId: patientUserId,
      tokenId: nextToken._id,
      title: 'Your Token Is Called!',
      message: `Token ${nextToken.tokenNumber}: Please proceed to ${roomLabel} (${nextToken.departmentId?.name || 'Department'}).`,
      type: 'CALLED',
    });

    emitToUser(String(patientUserId), 'token:called', {
      token: nextToken,
    });

    const state = await broadcastQueueAndNearTurnAlerts(departmentId, queueDate);

    res.json({ calledToken: nextToken, queueState: state });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/queue/tokens/:id/status (Staff)
 * Update token status during care workflow.
 */
const updateTokenStatus = async (req, res, next) => {
  try {
    const { status, counterNumber } = req.body;
    if (!status || !TOKEN_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed: ${TOKEN_STATUSES.join(', ')}`,
      });
    }

    const allowedTransitions = {
      WAITING: ['CALLED', 'IN_CONSULTATION', 'NO_SHOW', 'CANCELLED'],
      CALLED: ['IN_CONSULTATION', 'COMPLETED', 'NO_SHOW'],
      IN_CONSULTATION: ['COMPLETED'],
    };

    const token = await QueueToken.findById(req.params.id).populate(
      'departmentId',
      'name code'
    );
    if (!token) {
      return res.status(404).json({ message: 'Token not found' });
    }

    const validNext = allowedTransitions[token.status] || [];
    if (!validNext.includes(status)) {
      return res.status(400).json({
        message: `Cannot transition token from ${token.status} to ${status}`,
      });
    }

    const now = new Date();
    token.status = status;
    token.handledByStaffId = req.user._id;
    if (counterNumber) token.counterNumber = String(counterNumber).trim();

    if (status === 'CALLED') {
      token.calledAt = now;
      token.waitTimeMinutes = Math.max(
        0,
        Math.round((now - token.issuedAt) / 60000)
      );
    }

    if (status === 'IN_CONSULTATION') {
      if (!token.calledAt) {
        token.calledAt = now;
        token.waitTimeMinutes = Math.max(
          0,
          Math.round((now - token.issuedAt) / 60000)
        );
      }
      token.consultationStartedAt = now;
    }

    if (status === 'COMPLETED') {
      token.completedAt = now;
      const startRef = token.consultationStartedAt || token.calledAt || now;
      token.consultationDurationMinutes = Math.max(
        1,
        Math.round((now - startRef) / 60000)
      );
      if (token.waitTimeMinutes === null) {
        token.waitTimeMinutes = Math.max(
          0,
          Math.round(((token.calledAt || now) - token.issuedAt) / 60000)
        );
      }
    }

    await token.save();

    if (status === 'COMPLETED') {
      await refreshDepartmentAvgDuration(token.departmentId._id);
      await createAndEmitNotification({
        userId: token.patientId,
        tokenId: token._id,
        title: 'Consultation Completed',
        message: `Your visit for token ${token.tokenNumber} in ${token.departmentId.name} is marked completed. Thank you for visiting MediFlow 360.`,
        type: 'COMPLETED',
      });
    } else if (status === 'CALLED') {
      await createAndEmitNotification({
        userId: token.patientId,
        tokenId: token._id,
        title: 'Your Token Is Called!',
        message: `Token ${token.tokenNumber}: Please proceed to ${token.counterNumber || 'Counter 1'}.`,
        type: 'CALLED',
      });
    }

    emitToUser(String(token.patientId), 'token:updated', {
      tokenId: token._id,
      status: token.status,
      counterNumber: token.counterNumber,
    });

    const state = await broadcastQueueAndNearTurnAlerts(
      token.departmentId._id,
      token.queueDate
    );

    res.json({ token, queueState: state });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/queue/tokens/:id/triage (Staff)
 * Manage emergency priority according to hospital-approved triage.
 */
const updateTokenTriage = async (req, res, next) => {
  try {
    const { triageLevel, triageNotes } = req.body;

    if (!TRIAGE_LEVELS.includes(triageLevel)) {
      return res.status(400).json({
        message: `Invalid triageLevel. Allowed: ${TRIAGE_LEVELS.join(', ')}`,
      });
    }

    const token = await QueueToken.findById(req.params.id).populate(
      'departmentId',
      'name code'
    );
    if (!token) {
      return res.status(404).json({ message: 'Token not found' });
    }

    if (token.status !== 'WAITING') {
      return res.status(400).json({
        message: 'Triage priority can only be updated while token is WAITING',
      });
    }

    token.triageLevel = triageLevel;
    token.priorityScore = PRIORITY_SCORES[triageLevel];
    token.triageNotes = triageNotes ? String(triageNotes).trim().slice(0, 200) : '';
    token.handledByStaffId = req.user._id;
    await token.save();

    await createAndEmitNotification({
      userId: token.patientId,
      tokenId: token._id,
      title: 'Queue Priority Updated',
      message: `Your token ${token.tokenNumber} triage status was updated to ${triageLevel} by hospital staff.`,
      type: 'TRIAGE_UPDATED',
    });

    const state = await broadcastQueueAndNearTurnAlerts(
      token.departmentId._id,
      token.queueDate
    );

    res.json({ token, queueState: state });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  issueToken,
  getAllTokens,
  getTokenById,
  getTokenPositionAndWait,
  getMyTokens,
  cancelMyToken,
  getDepartmentQueue,
  callNextPatient,
  updateTokenStatus,
  updateTokenTriage,
};
