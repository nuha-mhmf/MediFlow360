import assert from 'node:assert/strict';
import {
  CONGESTION_LEVELS,
  predictWaitingTime,
  assessDepartmentCongestion,
} from './predictionService.js';

console.log('--- Testing Smart Waiting-Time Prediction Service ---');

// Test Case 1: Standard queue calculation with 1 counter
{
  const res = predictWaitingTime({
    patientsAhead: 3,
    activeServingCount: 1, // 4 patients total ahead/in room
    avgConsultationMinutes: 10,
    activeCounters: 1,
    isDoctorAvailable: true,
  });

  // batches = ceil(4 / 1) = 4 -> 4 * 10 = 40 minutes
  assert.equal(res.estimatedMinutes, 40);
  assert.equal(res.isGuaranteed, false);
  assert.ok(res.disclaimer.includes('not guaranteed'));
  assert.equal(res.isDoctorAvailable, true);
  console.log('✓ Test 1: Standard queue calculation (1 counter) passed');
}

// Test Case 2: Parallel active counters
{
  const res = predictWaitingTime({
    patientsAhead: 5,
    activeServingCount: 1, // 6 patients total
    avgConsultationMinutes: 10,
    activeCounters: 2, // 2 counters working in parallel
    isDoctorAvailable: true,
  });

  // batches = ceil(6 / 2) = 3 -> 3 * 10 = 30 minutes
  assert.equal(res.estimatedMinutes, 30);
  assert.equal(res.minMinutes, 24); // 30 * 0.8
  assert.equal(res.maxMinutes, 38); // 30 * 1.25
  console.log('✓ Test 2: Parallel active counters calculation passed');
}

// Test Case 3: Doctor is NOT available
{
  const res = predictWaitingTime({
    patientsAhead: 2,
    activeServingCount: 0,
    avgConsultationMinutes: 10,
    activeCounters: 1,
    isDoctorAvailable: false,
  });

  assert.equal(res.estimatedMinutes, null);
  assert.equal(res.isDoctorAvailable, false);
  assert.ok(res.formattedText.includes('Doctor Unavailable'));
  assert.equal(res.isGuaranteed, false);
  console.log('✓ Test 3: Doctor unavailable handling passed');
}

// Test Case 4: Zero patients ahead (Next Up)
{
  const res = predictWaitingTime({
    patientsAhead: 0,
    activeServingCount: 0,
    avgConsultationMinutes: 10,
    activeCounters: 1,
    isDoctorAvailable: true,
  });

  assert.equal(res.estimatedMinutes, 0);
  assert.ok(res.formattedText.includes('Next Up'));
  assert.equal(res.isGuaranteed, false);
  console.log('✓ Test 4: Zero patients ahead (Next up) passed');
}

// Test Case 5: Triage priority adjustment
{
  const normalRes = predictWaitingTime({
    patientsAhead: 4,
    activeServingCount: 1,
    avgConsultationMinutes: 12,
    activeCounters: 1,
    triagePriorityScore: 1,
  });

  const emergencyRes = predictWaitingTime({
    patientsAhead: 4,
    activeServingCount: 1,
    avgConsultationMinutes: 12,
    activeCounters: 1,
    triagePriorityScore: 3,
  });

  assert.ok(emergencyRes.estimatedMinutes < normalRes.estimatedMinutes);
  console.log('✓ Test 5: Triage emergency priority adjustment passed');
}

// Test Case 6: Department Congestion Assessment
{
  const lowCongestion = assessDepartmentCongestion({
    waitingCount: 1,
    activeCounters: 2,
    isDoctorAvailable: true,
    estimatedWaitMinutes: 5,
  });
  assert.equal(lowCongestion.level, CONGESTION_LEVELS.LOW);

  const modCongestion = assessDepartmentCongestion({
    waitingCount: 7,
    activeCounters: 2,
    isDoctorAvailable: true,
    estimatedWaitMinutes: 25,
  });
  assert.equal(modCongestion.level, CONGESTION_LEVELS.MODERATE);

  const highCongestion = assessDepartmentCongestion({
    waitingCount: 15,
    activeCounters: 2,
    isDoctorAvailable: true,
    estimatedWaitMinutes: 55,
  });
  assert.equal(highCongestion.level, CONGESTION_LEVELS.HIGH);

  const criticalCongestion = assessDepartmentCongestion({
    waitingCount: 4,
    activeCounters: 1,
    isDoctorAvailable: false,
    estimatedWaitMinutes: null,
  });
  assert.equal(criticalCongestion.level, CONGESTION_LEVELS.CRITICAL);
  console.log('✓ Test 6: Department congestion assessment passed');
}

console.log('--- ALL SMART PREDICTION UNIT TESTS PASSED ---');
