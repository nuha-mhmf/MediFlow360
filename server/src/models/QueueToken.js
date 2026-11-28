const mongoose = require('mongoose');

const PRIORITY_SCORES = {
  NORMAL: 1,
  URGENT: 2,
  EMERGENCY: 3,
};

const TOKEN_STATUSES = [
  'WAITING',
  'CALLED',
  'IN_CONSULTATION',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];

const TRIAGE_LEVELS = Object.keys(PRIORITY_SCORES);

const VISIT_TYPES = ['Walk-in', 'Scheduled', 'Follow-up', 'Referral'];

const queueTokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
    },
    queueDate: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    status: {
      type: String,
      enum: TOKEN_STATUSES,
      default: 'WAITING',
    },
    triageLevel: {
      type: String,
      enum: TRIAGE_LEVELS,
      default: 'NORMAL',
    },
    priorityScore: {
      type: Number,
      default: PRIORITY_SCORES.NORMAL,
    },
    triageNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    visitType: {
      type: String,
      enum: VISIT_TYPES,
      default: 'Walk-in',
    },
    counterNumber: {
      type: String,
      default: '',
      trim: true,
    },
    handledByStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    consultationStartedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    waitTimeMinutes: {
      type: Number,
      default: null,
    },
    consultationDurationMinutes: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

queueTokenSchema.index({
  departmentId: 1,
  queueDate: 1,
  status: 1,
  priorityScore: -1,
  sequenceNumber: 1,
});
queueTokenSchema.index({ patientId: 1, queueDate: 1, status: 1 });
queueTokenSchema.index({ queueDate: 1, departmentId: 1 });

const QueueToken = mongoose.model('QueueToken', queueTokenSchema);

module.exports = {
  QueueToken,
  PRIORITY_SCORES,
  TOKEN_STATUSES,
  TRIAGE_LEVELS,
  VISIT_TYPES,
};
