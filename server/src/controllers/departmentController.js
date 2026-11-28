const Department = require('../models/Department');
const { QueueToken } = require('../models/QueueToken');
const {
  getTodayDateString,
  calculateEstimatedWaitMinutes,
} = require('../services/queueService');
const {
  predictWaitingTime,
  assessDepartmentCongestion,
} = require('../services/predictionService');

const enrichDepartmentWithStats = (dept, countMap) => {
  const counts = countMap[String(dept._id)] || { waiting: 0, serving: 0 };
  const prediction = predictWaitingTime({
    patientsAhead: counts.waiting,
    activeServingCount: counts.serving,
    avgConsultationMinutes: dept.avgConsultationMinutes,
    activeCounters: dept.activeCounters,
    isDoctorAvailable: dept.isDoctorAvailable !== false,
  });

  const congestion = assessDepartmentCongestion({
    waitingCount: counts.waiting,
    activeCounters: dept.activeCounters,
    isDoctorAvailable: dept.isDoctorAvailable !== false,
    estimatedWaitMinutes: prediction.estimatedMinutes,
  });

  return {
    ...dept,
    waitingCount: counts.waiting,
    servingCount: counts.serving,
    estimatedWaitMinutes: prediction.estimatedMinutes,
    predictionDetails: prediction,
    congestion,
  };
};

/**
 * GET /api/departments
 * List active departments (or all when ?includeInactive=true for admin) with live wait stats.
 */
const listDepartments = async (req, res, next) => {
  try {
    const today = getTodayDateString();
    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === 'admin';
    const filter = includeInactive ? {} : { isActive: true };

    const departments = await Department.find(filter).sort({ name: 1 }).lean();

    const activeCounts = await QueueToken.aggregate([
      {
        $match: {
          queueDate: today,
          status: { $in: ['WAITING', 'CALLED', 'IN_CONSULTATION'] },
        },
      },
      {
        $group: {
          _id: { departmentId: '$departmentId', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = {};
    for (const row of activeCounts) {
      const deptId = String(row._id.departmentId);
      if (!countMap[deptId]) {
        countMap[deptId] = { waiting: 0, serving: 0 };
      }
      if (row._id.status === 'WAITING') {
        countMap[deptId].waiting += row.count;
      } else {
        countMap[deptId].serving += row.count;
      }
    }

    const enriched = departments.map((dept) =>
      enrichDepartmentWithStats(dept, countMap)
    );

    res.json({ departments: enriched });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/departments/:id
 */
const getDepartmentById = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id).lean();
    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }

    const today = getTodayDateString();
    const [waiting, serving] = await Promise.all([
      QueueToken.countDocuments({
        departmentId: department._id,
        queueDate: today,
        status: 'WAITING',
      }),
      QueueToken.countDocuments({
        departmentId: department._id,
        queueDate: today,
        status: { $in: ['CALLED', 'IN_CONSULTATION'] },
      }),
    ]);

    const prediction = predictWaitingTime({
      patientsAhead: waiting,
      activeServingCount: serving,
      avgConsultationMinutes: department.avgConsultationMinutes,
      activeCounters: department.activeCounters,
      isDoctorAvailable: department.isDoctorAvailable !== false,
    });

    const congestion = assessDepartmentCongestion({
      waitingCount: waiting,
      activeCounters: department.activeCounters,
      isDoctorAvailable: department.isDoctorAvailable !== false,
      estimatedWaitMinutes: prediction.estimatedMinutes,
    });

    res.json({
      department: {
        ...department,
        waitingCount: waiting,
        servingCount: serving,
        estimatedWaitMinutes: prediction.estimatedMinutes,
        predictionDetails: prediction,
        congestion,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/departments (Admin)
 */
const createDepartment = async (req, res, next) => {
  try {
    const {
      name,
      code,
      description,
      location,
      activeCounters,
      isDoctorAvailable,
      avgConsultationMinutes,
    } = req.body;

    if (!name || !code) {
      return res
        .status(400)
        .json({ message: 'Department name and code are required' });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    if (!/^[A-Z0-9]{2,6}$/.test(normalizedCode)) {
      return res.status(400).json({
        message: 'Department code must be 2-6 alphanumeric characters',
      });
    }

    if (activeCounters !== undefined && Number(activeCounters) < 1) {
      return res
        .status(400)
        .json({ message: 'Active counters must be at least 1' });
    }

    if (
      avgConsultationMinutes !== undefined &&
      Number(avgConsultationMinutes) < 1
    ) {
      return res
        .status(400)
        .json({ message: 'Average consultation minutes must be at least 1' });
    }

    const department = await Department.create({
      name: String(name).trim(),
      code: normalizedCode,
      description: description ? String(description).trim() : '',
      location: location ? String(location).trim() : 'Main Building',
      activeCounters: activeCounters ? Number(activeCounters) : 1,
      isDoctorAvailable: isDoctorAvailable !== undefined ? Boolean(isDoctorAvailable) : true,
      avgConsultationMinutes: avgConsultationMinutes
        ? Number(avgConsultationMinutes)
        : 10,
    });

    res.status(201).json({ department });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/departments/:id (Admin)
 */
const updateDepartment = async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'description',
      'location',
      'activeCounters',
      'isDoctorAvailable',
      'avgConsultationMinutes',
      'isActive',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.activeCounters !== undefined && Number(updates.activeCounters) < 1) {
      return res
        .status(400)
        .json({ message: 'Active counters must be at least 1' });
    }
    if (
      updates.avgConsultationMinutes !== undefined &&
      Number(updates.avgConsultationMinutes) < 1
    ) {
      return res
        .status(400)
        .json({ message: 'Average consultation minutes must be at least 1' });
    }

    const department = await Department.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }

    // Broadcast updated queue/wait-time estimates to connected clients
    const { broadcastQueueAndNearTurnAlerts } = require('../services/queueService');
    await broadcastQueueAndNearTurnAlerts(department._id);

    res.json({ department });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/departments/:id (Admin)
 * Soft-deactivates department if tokens exist, otherwise removes it.
 */
const deleteDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }

    const hasTokens = await QueueToken.exists({ departmentId: department._id });
    if (hasTokens) {
      department.isActive = false;
      await department.save();
      return res.json({
        message: 'Department deactivated (existing queue history preserved)',
        department,
      });
    }

    await department.deleteOne();
    res.json({ message: 'Department deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
