const express = require('express');
const {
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
} = require('../controllers/queueController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validateMiddleware');

const router = express.Router();

// Patient endpoints
router.post('/tokens', protect, authorize('patient'), issueToken);
router.get('/my-tokens', protect, authorize('patient'), getMyTokens);
router.patch(
  '/tokens/:id/cancel',
  protect,
  authorize('patient'),
  validateObjectIdParam('id'),
  cancelMyToken
);

// Token lookup, position, and estimated waiting time
router.get('/tokens', protect, authorize('staff', 'admin'), getAllTokens);
router.get(
  '/tokens/:id',
  protect,
  validateObjectIdParam('id'),
  getTokenById
);
router.get(
  '/tokens/:id/position',
  protect,
  validateObjectIdParam('id'),
  getTokenPositionAndWait
);

// Staff & Admin department queue workflow
router.get(
  '/department/:departmentId',
  protect,
  authorize('staff', 'admin'),
  validateObjectIdParam('departmentId'),
  getDepartmentQueue
);
router.post(
  '/department/:departmentId/call-next',
  protect,
  authorize('staff', 'admin'),
  validateObjectIdParam('departmentId'),
  callNextPatient
);
router.patch(
  '/tokens/:id/status',
  protect,
  authorize('staff', 'admin'),
  validateObjectIdParam('id'),
  updateTokenStatus
);
router.patch(
  '/tokens/:id/triage',
  protect,
  authorize('staff', 'admin'),
  validateObjectIdParam('id'),
  updateTokenTriage
);

module.exports = router;
