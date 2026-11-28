const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: 'Main Building',
      trim: true,
    },
    activeCounters: {
      type: Number,
      default: 1,
      min: 1,
    },
    isDoctorAvailable: {
      type: Boolean,
      default: true,
    },
    avgConsultationMinutes: {
      type: Number,
      default: 10,
      min: 1,
    },
    dailyTokenCounter: {
      type: Number,
      default: 0,
    },
    lastCounterDate: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);
