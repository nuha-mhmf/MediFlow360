const express = require('express');
const {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} = require('../controllers/departmentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', protect, listDepartments);
router.get('/:id', protect, validateObjectIdParam('id'), getDepartmentById);
router.post('/', protect, authorize('admin'), createDepartment);
router.patch(
  '/:id',
  protect,
  authorize('admin'),
  validateObjectIdParam('id'),
  updateDepartment
);
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  validateObjectIdParam('id'),
  deleteDepartment
);

module.exports = router;
