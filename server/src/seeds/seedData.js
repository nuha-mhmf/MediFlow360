require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const { QueueToken, PRIORITY_SCORES } = require('../models/QueueToken');
const Notification = require('../models/Notification');
const { getTodayDateString } = require('../services/queueService');

const seedDatabase = async () => {
  await connectDB();

  console.log('Clearing existing MediFlow 360 collections...');
  await Promise.all([
    Notification.deleteMany({}),
    QueueToken.deleteMany({}),
    User.deleteMany({}),
    Department.deleteMany({}),
  ]);

  const todayStr = getTodayDateString();

  // 1. Seed Departments
  const departments = await Department.insertMany([
    {
      name: 'General Medicine',
      code: 'GEN',
      description: 'Primary care, fever, general checkups, and chronic disease follow-ups.',
      location: 'Block A, Ground Floor',
      activeCounters: 2,
      avgConsultationMinutes: 10,
      dailyTokenCounter: 10,
      lastCounterDate: todayStr,
    },
    {
      name: 'Cardiology',
      code: 'CAR',
      description: 'Heart consultations, ECG reviews, and hypertension management.',
      location: 'Block B, Floor 2',
      activeCounters: 2,
      avgConsultationMinutes: 15,
      dailyTokenCounter: 7,
      lastCounterDate: todayStr,
    },
    {
      name: 'Orthopedics',
      code: 'ORT',
      description: 'Bone, joint, fracture care, and musculoskeletal consultations.',
      location: 'Block A, Floor 1',
      activeCounters: 1,
      avgConsultationMinutes: 12,
      dailyTokenCounter: 5,
      lastCounterDate: todayStr,
    },
    {
      name: 'Pediatrics',
      code: 'PED',
      description: 'Child health, immunizations, and pediatric acute care.',
      location: 'Block C, Ground Floor',
      activeCounters: 2,
      avgConsultationMinutes: 10,
      dailyTokenCounter: 6,
      lastCounterDate: todayStr,
    },
    {
      name: 'Emergency & Trauma',
      code: 'EMG',
      description: 'Immediate acute triage and urgent stabilization unit.',
      location: 'Emergency Wing, Gate 1',
      activeCounters: 3,
      avgConsultationMinutes: 8,
      dailyTokenCounter: 4,
      lastCounterDate: todayStr,
    },
  ]);

  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

  // 2. Seed Users
  const passwordHashes = {
    admin: await bcrypt.hash('admin123', 10),
    staff: await bcrypt.hash('staff123', 10),
    patient: await bcrypt.hash('patient123', 10),
  };

  const adminUser = await User.create({
    name: 'Dr. Kavita Nair (Admin)',
    email: 'admin@mediflow360.com',
    passwordHash: passwordHashes.admin,
    phone: '+91-9876500001',
    role: 'admin',
  });

  const genStaff = await User.create({
    name: 'Nurse Priya Menon',
    email: 'staff@mediflow360.com',
    passwordHash: passwordHashes.staff,
    phone: '+91-9876500002',
    role: 'staff',
    departmentId: deptByCode.GEN._id,
  });

  const carStaff = await User.create({
    name: 'Dr. Arjun Verma',
    email: 'cardio.staff@mediflow360.com',
    passwordHash: passwordHashes.staff,
    phone: '+91-9876500003',
    role: 'staff',
    departmentId: deptByCode.CAR._id,
  });

  const primaryPatient = await User.create({
    name: 'Aarav Sharma',
    email: 'patient@mediflow360.com',
    passwordHash: passwordHashes.patient,
    phone: '+91-9876500100',
    role: 'patient',
  });

  const samplePatients = await User.insertMany([
    {
      name: 'Ananya Patel',
      email: 'ananya@example.com',
      passwordHash: passwordHashes.patient,
      phone: '+91-9876500101',
      role: 'patient',
    },
    {
      name: 'Rohan Iyer',
      email: 'rohan@example.com',
      passwordHash: passwordHashes.patient,
      phone: '+91-9876500102',
      role: 'patient',
    },
    {
      name: 'Meera Krishnan',
      email: 'meera@example.com',
      passwordHash: passwordHashes.patient,
      phone: '+91-9876500103',
      role: 'patient',
    },
    {
      name: 'Vikram Singh',
      email: 'vikram@example.com',
      passwordHash: passwordHashes.patient,
      phone: '+91-9876500104',
      role: 'patient',
    },
  ]);

  // 3. Seed Historical Completed Tokens (today & past 3 days) for Analytics
  const tokensToInsert = [];
  const baseDate = new Date();

  const createHistoricalToken = ({
    dept,
    seq,
    daysAgo,
    hour,
    patient,
    staff,
    waitMins,
    consultMins,
    triageLevel = 'NORMAL',
    status = 'COMPLETED',
  }) => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, Math.floor(Math.random() * 45), 0, 0);
    const qDate = getTodayDateString(d);

    const calledAt = new Date(d.getTime() + waitMins * 60000);
    const startedAt = new Date(calledAt.getTime() + 60000);
    const completedAt = new Date(startedAt.getTime() + consultMins * 60000);

    tokensToInsert.push({
      tokenNumber: `${dept.code}-${String(seq).padStart(3, '0')}`,
      sequenceNumber: seq,
      queueDate: qDate,
      patientId: patient._id,
      departmentId: dept._id,
      status,
      triageLevel,
      priorityScore: PRIORITY_SCORES[triageLevel],
      handledByStaffId: staff._id,
      counterNumber: 'Room 1',
      issuedAt: d,
      calledAt: status === 'CANCELLED' ? null : calledAt,
      consultationStartedAt: status === 'COMPLETED' ? startedAt : null,
      completedAt: status === 'COMPLETED' ? completedAt : null,
      waitTimeMinutes: status === 'CANCELLED' ? null : waitMins,
      consultationDurationMinutes: status === 'COMPLETED' ? consultMins : null,
    });
  };

  // Today's completed tokens across peak hours (9 AM - 12 PM, 2 PM - 5 PM)
  const todayCompletedSpecs = [
    ['GEN', 1, 9, 12, 9],
    ['GEN', 2, 9, 14, 11],
    ['GEN', 3, 10, 18, 10],
    ['GEN', 4, 10, 22, 12],
    ['GEN', 5, 11, 20, 9],
    ['GEN', 6, 11, 16, 10],
    ['CAR', 1, 9, 19, 14],
    ['CAR', 2, 10, 24, 16],
    ['CAR', 3, 10, 21, 15],
    ['CAR', 4, 11, 17, 14],
    ['ORT', 1, 10, 25, 13],
    ['ORT', 2, 11, 28, 12],
    ['ORT', 3, 12, 18, 11],
    ['PED', 1, 9, 11, 8],
    ['PED', 2, 10, 15, 10],
    ['PED', 3, 11, 14, 9],
    ['PED', 4, 14, 12, 10],
    ['EMG', 1, 9, 4, 8],
    ['EMG', 2, 11, 5, 9],
    ['EMG', 3, 15, 6, 7],
  ];

  todayCompletedSpecs.forEach(([code, seq, hour, waitMins, consultMins], idx) => {
    createHistoricalToken({
      dept: deptByCode[code],
      seq,
      daysAgo: 0,
      hour,
      patient: samplePatients[idx % samplePatients.length],
      staff: code === 'CAR' ? carStaff : genStaff,
      waitMins,
      consultMins,
      triageLevel: code === 'EMG' ? 'EMERGENCY' : idx % 5 === 0 ? 'URGENT' : 'NORMAL',
    });
  });

  // Past 3 days historical records for 7-day trend view
  for (let daysAgo = 1; daysAgo <= 3; daysAgo += 1) {
    [
      ['GEN', 1, 10, 16, 10],
      ['GEN', 2, 11, 19, 11],
      ['GEN', 3, 16, 14, 9],
      ['CAR', 1, 10, 22, 15],
      ['ORT', 1, 11, 24, 12],
      ['PED', 1, 15, 13, 9],
      ['EMG', 1, 13, 5, 8],
    ].forEach(([code, seq, hour, waitMins, consultMins], idx) => {
      createHistoricalToken({
        dept: deptByCode[code],
        seq,
        daysAgo,
        hour,
        patient: samplePatients[(idx + daysAgo) % samplePatients.length],
        staff: code === 'CAR' ? carStaff : genStaff,
        waitMins,
        consultMins,
      });
    });
  }

  // Active live waiting tokens for today so Staff dashboard has an immediate queue to manage
  const now = new Date();
  tokensToInsert.push(
    {
      tokenNumber: 'GEN-007',
      sequenceNumber: 7,
      queueDate: todayStr,
      patientId: samplePatients[0]._id,
      departmentId: deptByCode.GEN._id,
      status: 'IN_CONSULTATION',
      triageLevel: 'NORMAL',
      priorityScore: PRIORITY_SCORES.NORMAL,
      visitType: 'Walk-in',
      counterNumber: 'Room 1',
      handledByStaffId: genStaff._id,
      issuedAt: new Date(now.getTime() - 25 * 60000),
      calledAt: new Date(now.getTime() - 7 * 60000),
      consultationStartedAt: new Date(now.getTime() - 5 * 60000),
      waitTimeMinutes: 18,
    },
    {
      tokenNumber: 'GEN-008',
      sequenceNumber: 8,
      queueDate: todayStr,
      patientId: samplePatients[1]._id,
      departmentId: deptByCode.GEN._id,
      status: 'WAITING',
      triageLevel: 'NORMAL',
      priorityScore: PRIORITY_SCORES.NORMAL,
      visitType: 'Scheduled',
      issuedAt: new Date(now.getTime() - 18 * 60000),
    },
    {
      tokenNumber: 'GEN-009',
      sequenceNumber: 9,
      queueDate: todayStr,
      patientId: samplePatients[2]._id,
      departmentId: deptByCode.GEN._id,
      status: 'WAITING',
      triageLevel: 'URGENT',
      priorityScore: PRIORITY_SCORES.URGENT,
      triageNotes: 'Approved triage priority — senior citizen assistance',
      visitType: 'Walk-in',
      issuedAt: new Date(now.getTime() - 12 * 60000),
    },
    {
      tokenNumber: 'GEN-010',
      sequenceNumber: 10,
      queueDate: todayStr,
      patientId: samplePatients[3]._id,
      departmentId: deptByCode.GEN._id,
      status: 'WAITING',
      triageLevel: 'NORMAL',
      priorityScore: PRIORITY_SCORES.NORMAL,
      visitType: 'Follow-up',
      issuedAt: new Date(now.getTime() - 6 * 60000),
    },
    {
      tokenNumber: 'CAR-005',
      sequenceNumber: 5,
      queueDate: todayStr,
      patientId: samplePatients[0]._id,
      departmentId: deptByCode.CAR._id,
      status: 'WAITING',
      triageLevel: 'NORMAL',
      priorityScore: PRIORITY_SCORES.NORMAL,
      visitType: 'Follow-up',
      issuedAt: new Date(now.getTime() - 15 * 60000),
    }
  );

  await QueueToken.insertMany(tokensToInsert);

  await Notification.create({
    userId: primaryPatient._id,
    title: 'Welcome to MediFlow 360',
    message: 'Select any hospital department to receive your live digital queue token.',
    type: 'TOKEN_ISSUED',
  });

  console.log('Seed completed successfully!');
  console.log('Demo Accounts:');
  console.log(`  Patient: ${primaryPatient.email} / patient123`);
  console.log(`  Staff:   ${genStaff.email} / staff123`);
  console.log(`  Admin:   ${adminUser.email} / admin123`);
  process.exit(0);
};

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
