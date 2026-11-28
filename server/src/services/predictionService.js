/**
 * Reusable Smart Waiting-Time & Congestion Prediction Service
 * 
 * Rule-based heuristic model considering:
 * 1. Queue position & number of patients ahead
 * 2. Department average consultation duration (rolling empirical average or baseline)
 * 3. Doctor/Counter availability status (active counters, doctorOnDuty flag)
 * 4. Priority weights (Emergency/Urgent queue shifts)
 * 5. Transparent disclaimer flag (estimates are dynamic and not guaranteed)
 */

const CONGESTION_LEVELS = {
  LOW: 'LOW',         // Smooth flow, short wait (< 15 min or < 3 waiting per doctor)
  MODERATE: 'MODERATE', // Normal clinic load (15-40 min)
  HIGH: 'HIGH',       // Heavy load (> 40 min or > 6 waiting per doctor)
  CRITICAL: 'CRITICAL', // Over capacity / Doctor unavailable while patients wait
};

/**
 * Predict estimated waiting time for a patient.
 *
 * @param {Object} params
 * @param {number} params.patientsAhead - Number of patients ahead in the queue (or queue position - 1)
 * @param {number} params.activeServingCount - Patients currently CALLED or IN_CONSULTATION
 * @param {number} params.avgConsultationMinutes - Average consultation duration in minutes for the department
 * @param {number} params.activeCounters - Number of staffed counters/doctors
 * @param {boolean} params.isDoctorAvailable - Whether the doctor/counter is currently on duty & available
 * @param {number} [params.triagePriorityScore=1] - Patient's own triage priority (1=NORMAL, 2=URGENT, 3=EMERGENCY)
 * @returns {Object} Prediction result with wait time, range, confidence, and disclaimer
 */
const predictWaitingTime = ({
  patientsAhead = 0,
  activeServingCount = 0,
  avgConsultationMinutes = 10,
  activeCounters = 1,
  isDoctorAvailable = true,
  triagePriorityScore = 1,
}) => {
  const safeAvg = Math.max(Number(avgConsultationMinutes) || 10, 2);
  const safeCounters = Math.max(Number(activeCounters) || 1, 1);
  const effectivePatientsAhead = Math.max(0, Number(patientsAhead) || 0);
  const effectiveServing = Math.max(0, Number(activeServingCount) || 0);

  // If doctor is NOT available, queue is stalled
  if (!isDoctorAvailable || safeCounters === 0) {
    return {
      estimatedMinutes: null,
      minMinutes: null,
      maxMinutes: null,
      formattedText: 'Doctor Unavailable / On Break',
      isDoctorAvailable: false,
      isGuaranteed: false,
      disclaimer: 'Predictions are estimated indicators and are not guaranteed. Actual consultation times vary based on medical urgency.',
      patientsAhead: effectivePatientsAhead,
      activeCounters: 0,
      confidence: 'LOW',
    };
  }

  // If patient is at the very front and a counter is free
  const totalAhead = effectivePatientsAhead + effectiveServing;
  if (totalAhead === 0) {
    return {
      estimatedMinutes: 0,
      minMinutes: 0,
      maxMinutes: 2,
      formattedText: 'Next Up (< 2 min)',
      isDoctorAvailable: true,
      isGuaranteed: false,
      disclaimer: 'Predictions are estimated indicators and are not guaranteed. Actual consultation times vary based on medical urgency.',
      patientsAhead: 0,
      activeCounters: safeCounters,
      confidence: 'HIGH',
    };
  }

  // Batch rounds calculation across active parallel counters
  const batches = Math.ceil(totalAhead / safeCounters);
  let baseMinutes = batches * safeAvg;

  // Emergency or urgent priority adjustments for internal estimation
  if (triagePriorityScore === 3) {
    // EMERGENCY: Expected to be attended next as soon as a doctor frees up
    baseMinutes = Math.min(baseMinutes, Math.round(safeAvg * 0.5));
  } else if (triagePriorityScore === 2) {
    // URGENT: Slight compression in line ahead of Normal patients
    baseMinutes = Math.max(2, Math.round(baseMinutes * 0.85));
  }

  // Realistic prediction window (+/- 20%)
  const minMinutes = Math.max(1, Math.round(baseMinutes * 0.8));
  const maxMinutes = Math.max(minMinutes + 2, Math.round(baseMinutes * 1.25));

  return {
    estimatedMinutes: baseMinutes,
    minMinutes,
    maxMinutes,
    formattedText: `${baseMinutes} min`,
    isDoctorAvailable: true,
    isGuaranteed: false,
    disclaimer: 'Predictions are estimated indicators and are not guaranteed. Actual consultation times vary based on medical urgency.',
    patientsAhead: effectivePatientsAhead,
    activeCounters: safeCounters,
    avgConsultationMinutes: safeAvg,
    confidence: batches <= 3 ? 'HIGH' : batches <= 7 ? 'MEDIUM' : 'MODERATE',
  };
};

/**
 * Assess department congestion level based on waiting queue volume, doctor availability, and average wait.
 *
 * @param {Object} params
 * @param {number} params.waitingCount
 * @param {number} params.activeCounters
 * @param {boolean} params.isDoctorAvailable
 * @param {number} params.estimatedWaitMinutes
 * @returns {Object} Congestion report { level, score, label, color, description }
 */
const assessDepartmentCongestion = ({
  waitingCount = 0,
  activeCounters = 1,
  isDoctorAvailable = true,
  estimatedWaitMinutes = 0,
}) => {
  const wait = Math.max(0, Number(waitingCount) || 0);
  const counters = Math.max(1, Number(activeCounters) || 1);
  const waitTime = estimatedWaitMinutes === null ? 999 : Number(estimatedWaitMinutes) || 0;

  if (!isDoctorAvailable) {
    return {
      level: CONGESTION_LEVELS.CRITICAL,
      score: 100,
      label: 'Doctor Away',
      badgeColor: 'rose',
      description: 'Doctor unavailable; consultations currently paused.',
    };
  }

  const ratio = wait / counters;

  if (ratio > 6 || waitTime >= 45) {
    return {
      level: CONGESTION_LEVELS.HIGH,
      score: Math.min(95, Math.round(ratio * 12)),
      label: 'High Congestion',
      badgeColor: 'rose',
      description: 'Department experiencing heavy backlog. Expect extended wait times.',
    };
  }

  if (ratio >= 3 || waitTime >= 20) {
    return {
      level: CONGESTION_LEVELS.MODERATE,
      score: Math.min(70, Math.round(ratio * 10)),
      label: 'Moderate Flow',
      badgeColor: 'amber',
      description: 'Normal outpatient volume with steady movement.',
    };
  }

  return {
    level: CONGESTION_LEVELS.LOW,
    score: Math.max(10, Math.round(ratio * 8)),
    label: 'Smooth Flow',
    badgeColor: 'emerald',
    description: 'Minimal wait times and immediate counter capacity.',
  };
};

module.exports = {
  CONGESTION_LEVELS,
  predictWaitingTime,
  assessDepartmentCongestion,
};
