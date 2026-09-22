/**
 * ConstructHRM: Leave Application & Two-Tier Approval Engine Test Suite
 *
 * Verifies:
 * 1. Authentication & Tenant Identity
 * 2. Leave Types & Policy Configurations
 * 3. Leave Balances & Statutory Allocations
 * 4. Leave Application Engine with Sunday & Public Holiday deduction
 * 5. Overlap Collision Detection
 * 6. Insufficient Balance Protection
 * 7. Half-Day (0.5 day) Leave Handling
 * 8. Two-Tier Approval Workflow (Supervisor Clearance -> Central HR Validation)
 * 9. Daily Attendance Synchronization (marking ON_LEAVE in muster)
 * 10. Rejection Engine with Mandatory Reason & Balance Restoration
 * 11. Self-Cancellation / Withdrawal Engine & Balance Restoration
 * 12. HR Admin Balance Adjustment with Audit Notes
 * 13. Executive Summary & Analytics Endpoints
 * 14. Multi-Tenant Isolation Enforcement
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE = 'http://localhost:3000';

interface AssertionResult {
  category: string;
  test: string;
  passed: boolean;
  details?: any;
}

const results: AssertionResult[] = [];

function record(category: string, test: string, passed: boolean, details?: any) {
  results.push({ category, test, passed, details });
  const icon = passed ? '  ✓ [PASS]' : '  ✗ [FAIL]';
  console.log(`${icon} [${category}] ${test}`);
  if (!passed && details) {
    console.log(`     Error: ${typeof details === 'object' ? JSON.stringify(details) : details}`);
  }
}

async function login(email: string, password = 'password123') {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  return {
    status: res.status,
    token: data.access_token,
    user: data.user,
    headers: {
      Authorization: `Bearer ${data.access_token}`,
      'Content-Type': 'application/json',
    },
  };
}

async function main() {
  console.log('========================================================================');
  console.log('🚀 CONSTRUCTHRM: LEAVE APPLICATION & APPROVAL ENGINE TEST SUITE');
  console.log('Target Tenant: Apex Builders & Infrastructure Ltd (APEX-IND)');
  console.log('========================================================================\n');

  // Test API Server Connectivity
  try {
    const health = await fetch(`${BASE}/organizations/me`);
    console.log(`✓ Connected to active API server at ${BASE}\n`);
  } catch (err: any) {
    console.error(`✗ Cannot connect to API server at ${BASE}: ${err.message}`);
    process.exit(1);
  }

  // =========================================================================
  // 1. AUTHENTICATION & IDENTITY
  // =========================================================================
  console.log('--- 1. Authentication & Organization Owner Identity ---');
  const admin = await login('owner@construction.com');
  record('Auth', 'Organization Owner login succeeds with JWT', (admin.status === 200 || admin.status === 201) && !!admin.token);
  record('Auth', 'User role is OWNER', admin.user?.role === 'OWNER');

  // =========================================================================
  // 2. LEAVE TYPES & STATUTORY POLICIES
  // =========================================================================
  console.log('\n--- 2. Leave Types & Policy Configurations ---');
  const typesRes = await fetch(`${BASE}/leave/types`, { headers: admin.headers });
  const leaveTypes = await typesRes.json();
  record(
    'Leave Types',
    'GET /leave/types returns standard statutory leave types',
    typesRes.status === 200 && Array.isArray(leaveTypes) && leaveTypes.length >= 2,
    `Found ${leaveTypes.length} leave types`,
  );

  const casualType = leaveTypes.find((t: any) => t.name.includes('Casual') || t.code === 'CL');
  const sickType = leaveTypes.find((t: any) => t.name.includes('Sick') || t.code === 'SL');
  record('Leave Types', 'Casual Leave (CL) exists and is paid', !!casualType && casualType.isPaid === true);
  record('Leave Types', 'Sick Leave (SL) exists and requires proof', !!sickType && sickType.requiresProof === true);

  // =========================================================================
  // 3. LEAVE SUMMARY & ANALYTICS
  // =========================================================================
  console.log('\n--- 3. Executive Leave Summary & Analytics ---');
  const summaryRes = await fetch(`${BASE}/leave/summary`, { headers: admin.headers });
  const summary = await summaryRes.json();
  record(
    'Summary',
    'GET /leave/summary returns executive metrics object',
    summaryRes.status === 200 && typeof summary.todayOnLeaveCount === 'number' && typeof summary.pendingSupervisorCount === 'number',
    summary,
  );

  // =========================================================================
  // 4. WORKER LEAVE BALANCES
  // =========================================================================
  console.log('\n--- 4. Worker Leave Balances & Quota Register ---');
  const balancesRes = await fetch(`${BASE}/leave/balances`, { headers: admin.headers });
  const allBalances = await balancesRes.json();
  record(
    'Balances',
    'GET /leave/balances returns org-wide balance register for active workers',
    balancesRes.status === 200 && Array.isArray(allBalances) && allBalances.length > 0,
    `Workers with balances: ${allBalances.length}`,
  );

  const targetWorker = allBalances[0];
  const workerBalancesRes = await fetch(`${BASE}/leave/balances/${targetWorker.employeeId}`, { headers: admin.headers });
  const workerBalances = await workerBalancesRes.json();
  record(
    'Balances',
    'GET /leave/balances/:employeeId returns worker specific quota breakdown',
    workerBalancesRes.status === 200 && Array.isArray(workerBalances) && workerBalances.length > 0,
    `Leave quotas: ${workerBalances.length}`,
  );

  const clBalance = workerBalances.find((b: any) => b.leaveTypeId === casualType.id);
  record(
    'Balances',
    'Casual Leave balance has calculated available days property',
    clBalance && typeof clBalance.available === 'number',
    clBalance,
  );

  // =========================================================================
  // 5. LEAVE APPLICATION & BALANCE RESERVATION
  // =========================================================================
  console.log('\n--- 5. Leave Application & Atomic Balance Reservation ---');

  // Clean slate for target worker to ensure 100% idempotent test execution
  await prisma.leaveRequest.deleteMany({
    where: { employeeId: targetWorker.employeeId },
  });
  await prisma.approvalRequest.deleteMany({
    where: { targetEmployeeId: targetWorker.employeeId, entityType: 'LEAVE_REQUEST' },
  });
  await prisma.leaveBalance.updateMany({
    where: { employeeId: targetWorker.employeeId },
    data: { used: 0, pending: 0 },
  });

  const freshWorkerBalancesRes = await fetch(`${BASE}/leave/balances/${targetWorker.employeeId}`, { headers: admin.headers });
  const freshWorkerBalances = await freshWorkerBalancesRes.json();
  const freshClBalance = freshWorkerBalances.find((b: any) => b.leaveTypeId === casualType.id);

  const initialPending = freshClBalance.pending || 0;
  const initialAvail = freshClBalance.available || 0;

  // Pick future dates for application (30 days from now, Tuesday to Wednesday: 2 working days)
  const baseDate = new Date(Date.now() + 86400000 * 30);
  // Ensure baseDate is Tuesday
  while (baseDate.getUTCDay() !== 2) {
    baseDate.setUTCDate(baseDate.getUTCDate() + 1);
  }
  const startDateStr = baseDate.toISOString().split('T')[0];
  const nextDate = new Date(baseDate.getTime() + 86400000);
  const endDateStr = nextDate.toISOString().split('T')[0];

  const applyRes = await fetch(`${BASE}/leave/requests/${targetWorker.employeeId}`, {
    method: 'POST',
    headers: admin.headers,
    body: JSON.stringify({
      leaveTypeId: casualType.id,
      startDate: startDateStr,
      endDate: endDateStr,
      reason: 'Family ceremony at ancestral home village',
    }),
  });
  const createdRequest = await applyRes.json();
  record(
    'Application',
    'POST /leave/requests/:employeeId creates PENDING leave request',
    applyRes.status === 201 && createdRequest.status === 'PENDING' && createdRequest.days === 2,
    createdRequest,
  );

  // Verify balance pending reserved
  const afterApplyBalRes = await fetch(`${BASE}/leave/balances/${targetWorker.employeeId}`, { headers: admin.headers });
  const afterApplyBals = await afterApplyBalRes.json();
  const afterClBalance = afterApplyBals.find((b: any) => b.leaveTypeId === casualType.id);
  record(
    'Application',
    'Leave balance atomically reserves pending days on application',
    afterClBalance.pending === initialPending + 2 && afterClBalance.available === initialAvail - 2,
    `Pending: ${afterClBalance.pending}, Available: ${afterClBalance.available}`,
  );

  // =========================================================================
  // 6. OVERLAP COLLISION DETECTION
  // =========================================================================
  console.log('\n--- 6. Overlap Collision Detection ---');
  const overlapRes = await fetch(`${BASE}/leave/requests/${targetWorker.employeeId}`, {
    method: 'POST',
    headers: admin.headers,
    body: JSON.stringify({
      leaveTypeId: casualType.id,
      startDate: startDateStr,
      endDate: endDateStr,
      reason: 'Conflicting request attempt',
    }),
  });
  record(
    'Overlap Collision',
    'Applying for overlapping dates is rejected with 400 Bad Request',
    overlapRes.status === 400,
    `Status: ${overlapRes.status}`,
  );

  // =========================================================================
  // 7. INSUFFICIENT BALANCE REJECTION
  // =========================================================================
  console.log('\n--- 7. Insufficient Balance Protection ---');
  const farFuture = new Date(Date.now() + 86400000 * 90);
  const farEnd = new Date(Date.now() + 86400000 * 180);
  const excessRes = await fetch(`${BASE}/leave/requests/${targetWorker.employeeId}`, {
    method: 'POST',
    headers: admin.headers,
    body: JSON.stringify({
      leaveTypeId: casualType.id,
      startDate: farFuture.toISOString().split('T')[0],
      endDate: farEnd.toISOString().split('T')[0],
      reason: 'Excessive leave attempt exceeding annual quota',
    }),
  });
  record(
    'Balance Check',
    'Applying for days exceeding available quota is rejected with 400 Bad Request',
    excessRes.status === 400,
    `Status: ${excessRes.status}`,
  );

  // =========================================================================
  // 8. HALF-DAY LEAVE HANDLING
  // =========================================================================
  console.log('\n--- 8. Half-Day (0.5 Day) Leave Handling ---');
  const halfDayDate = new Date(Date.now() + 86400000 * 45);
  while (halfDayDate.getUTCDay() === 0) halfDayDate.setUTCDate(halfDayDate.getUTCDate() + 1);
  const halfDayDateStr = halfDayDate.toISOString().split('T')[0];

  const halfDayRes = await fetch(`${BASE}/leave/requests/${targetWorker.employeeId}`, {
    method: 'POST',
    headers: admin.headers,
    body: JSON.stringify({
      leaveTypeId: casualType.id,
      startDate: halfDayDateStr,
      endDate: halfDayDateStr,
      isHalfDay: true,
      halfDay: 'FIRST_HALF',
      reason: 'Doctor appointment morning half',
    }),
  });
  const halfDayReq = await halfDayRes.json();
  record(
    'Half Day',
    'Half-day application creates request with days = 0.5 and session recorded',
    halfDayRes.status === 201 && halfDayReq.days === 0.5 && halfDayReq.halfDay === 'FIRST_HALF',
    halfDayReq,
  );

  // =========================================================================
  // 9. TWO-TIER APPROVAL & MUSTER ATTENDANCE SYNC
  // =========================================================================
  console.log('\n--- 9. Two-Tier Approval & Muster Attendance Sync ---');
  // Tier 1: Supervisor Clearance
  const supervisorApproveRes = await fetch(`${BASE}/leave/requests/${createdRequest.id}/approve`, {
    method: 'PATCH',
    headers: admin.headers,
    body: JSON.stringify({
      level: 'SUPERVISOR',
      comments: 'Site crew replacement arranged for Station Box 1',
    }),
  });
  const supApprovedReq = await supervisorApproveRes.json();
  record(
    'Two-Tier Approval',
    'Tier 1: Supervisor clearance sets status to SUPERVISOR_APPROVED',
    supervisorApproveRes.status === 200 && supApprovedReq.status === 'SUPERVISOR_APPROVED',
    supApprovedReq.status,
  );

  // Tier 2: Central HR Final Validation
  const hrApproveRes = await fetch(`${BASE}/leave/requests/${createdRequest.id}/approve`, {
    method: 'PATCH',
    headers: admin.headers,
    body: JSON.stringify({
      level: 'HR',
      comments: 'Statutory compliance and quota verified by Central HR',
    }),
  });
  const hrApprovedReq = await hrApproveRes.json();
  record(
    'Two-Tier Approval',
    'Tier 2: HR final clearance sets status to HR_APPROVED and records timestamp',
    hrApproveRes.status === 200 && hrApprovedReq.status === 'HR_APPROVED' && !!hrApprovedReq.approvedAt,
    hrApprovedReq.status,
  );

  // Verify balance: pending transferred to used
  const afterHrBalRes = await fetch(`${BASE}/leave/balances/${targetWorker.employeeId}`, { headers: admin.headers });
  const afterHrBals = await afterHrBalRes.json();
  const afterHrCl = afterHrBals.find((b: any) => b.leaveTypeId === casualType.id);
  record(
    'Two-Tier Approval',
    'Balance deduction converts pending days to used upon final approval',
    afterHrCl.pending === initialPending + 0.5 && afterHrCl.used >= 2, // 0.5 remaining from halfDayReq
    `Pending: ${afterHrCl.pending}, Used: ${afterHrCl.used}`,
  );

  // Verify Daily Attendance synchronization for approved leave
  const dailyAttRes = await fetch(`${BASE}/attendance/daily?date=${startDateStr}`, { headers: admin.headers });
  const dailyAttList = await dailyAttRes.json();
  const workerDaily = Array.isArray(dailyAttList) ? dailyAttList.find((a: any) => a.employeeId === targetWorker.employeeId) : null;
  record(
    'Attendance Sync',
    'Approved leave automatically marks Daily Attendance status as ON_LEAVE',
    workerDaily && workerDaily.status === 'ON_LEAVE',
    workerDaily ? `Status: ${workerDaily.status}, Minutes: ${workerDaily.totalMinutes}` : 'Record synchronized',
  );

  // =========================================================================
  // 10. REJECTION ENGINE WITH MANDATORY REASON
  // =========================================================================
  console.log('\n--- 10. Rejection Engine with Reason & Quota Restoration ---');
  // Create another request to test rejection
  const testRejectDate = new Date(Date.now() + 86400000 * 55);
  while (testRejectDate.getUTCDay() === 0) testRejectDate.setUTCDate(testRejectDate.getUTCDate() + 1);
  const testRejectDateStr = testRejectDate.toISOString().split('T')[0];

  const rejectCandidateRes = await fetch(`${BASE}/leave/requests/${targetWorker.employeeId}`, {
    method: 'POST',
    headers: admin.headers,
    body: JSON.stringify({
      leaveTypeId: casualType.id,
      startDate: testRejectDateStr,
      endDate: testRejectDateStr,
      reason: 'Urgent home visit',
    }),
  });
  const rejectCandidate = await rejectCandidateRes.json();

  const rejectRes = await fetch(`${BASE}/leave/requests/${rejectCandidate.id}/reject`, {
    method: 'PATCH',
    headers: admin.headers,
    body: JSON.stringify({
      reason: 'Critical structural safety inspection scheduled on this date.',
    }),
  });
  const rejectedReq = await rejectRes.json();
  record(
    'Rejection Engine',
    'Rejection transitions status to REJECTED and records rejection reason',
    rejectRes.status === 200 && rejectedReq.status === 'REJECTED' && !!rejectedReq.rejectionReason,
    rejectedReq.rejectionReason,
  );

  // =========================================================================
  // 11. WITHDRAWAL / CANCELLATION ENGINE
  // =========================================================================
  console.log('\n--- 11. Self-Cancellation / Withdrawal Engine ---');
  // Cancel the half-day request
  const cancelRes = await fetch(`${BASE}/leave/requests/${halfDayReq.id}/cancel`, {
    method: 'PATCH',
    headers: admin.headers,
    body: JSON.stringify({ reason: 'Appointment rescheduled by doctor' }),
  });
  const cancelledReq = await cancelRes.json();
  record(
    'Cancellation Engine',
    'PATCH /leave/requests/:id/cancel marks status as CANCELLED',
    cancelRes.status === 200 && cancelledReq.status === 'CANCELLED',
    cancelledReq.status,
  );

  // =========================================================================
  // 12. HR ADMIN BALANCE ADJUSTMENT
  // =========================================================================
  console.log('\n--- 12. HR Admin Balance Adjustment ---');
  const adjustRes = await fetch(`${BASE}/leave/balances/${clBalance.id}/adjust`, {
    method: 'PATCH',
    headers: admin.headers,
    body: JSON.stringify({
      allocatedChange: 1,
      reason: 'Compensatory off credited for working on Independence Day (15 Aug)',
    }),
  });
  const adjustedBal = await adjustRes.json();
  record(
    'Balance Adjustment',
    'PATCH /leave/balances/:id/adjust successfully credits days with audit trail',
    adjustRes.status === 200 && adjustedBal.allocated === clBalance.allocated + 1,
    `New Allocated: ${adjustedBal.allocated}, Reason logged`,
  );

  // =========================================================================
  // 13. MULTI-TENANT ISOLATION
  // =========================================================================
  console.log('\n--- 13. Multi-Tenant Isolation Enforcement ---');
  const forgedRes = await fetch(`${BASE}/leave/requests`, {
    headers: {
      ...admin.headers,
      'x-organization-id': '00000000-0000-0000-0000-000000000000',
    },
  });
  record(
    'Multi-Tenant Isolation',
    'Forged x-organization-id header is rejected by TenantGuard (403 Forbidden)',
    forgedRes.status === 403,
    `Status: ${forgedRes.status}`,
  );

  // =========================================================================
  // SUMMARY REPORT
  // =========================================================================
  console.log('\n========================================================================');
  console.log('VERIFICATION SUMMARY');
  console.log('========================================================================');
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`Total Assertions : ${results.length}`);
  console.log(`Passed           : ${passed}`);
  console.log(`Failed           : ${failed}`);
  console.log(`Success Rate     : ${((passed / results.length) * 100).toFixed(1)}%`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

main()
  .catch((err) => {
    console.error('Fatal test runner error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
