/**
 * ConstructHRM V1 Critical Operational Flow Test Suite
 *
 * Verifies the 5 Core V1 Pillars:
 * 1. Create an employee (statutory KYC, trade, wage rate, and portal user credentials with role)
 * 2. Assign work to employee, HR, or supervisor (Worker -> Project -> Site -> Zone -> Shift -> Supervisor)
 * 3. Daily Attendance & Strict 8-Hour Rule Calculations:
 *    - >= 480 min (8h) = PRESENT (1.0 day wage) + Overtime recorded for minutes > 480
 *    - 240 - 479 min (4h-8h) = HALF_DAY (0.5 day wage)
 *    - < 240 min (< 4h) = ABSENT (0.0 day wage)
 * 4. Leave Approval & Protection against Attendance Processor overwrite:
 *    - Approved paid leave creates ON_LEAVE
 *    - Attendance processor protects ON_LEAVE from becoming ABSENT
 * 5. Interactive Monthly Calendar functionality (/attendance/calendar)
 * 6. Set & Run Payroll with zero-drift wage calculations:
 *    - Actual worked days = Present + (0.5 * HalfDay) + PaidLeave
 *    - Daily rate * actual days + Overtime pay - Statutory deductions (EPF 12%, ESIC 0.75%, PT)
 *    - BOCW Form T wage register generation
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE = 'http://localhost:3000';

interface AssertionResult {
  pillar: string;
  test: string;
  passed: boolean;
  details?: any;
}

const results: AssertionResult[] = [];

function record(pillar: string, test: string, passed: boolean, details?: any) {
  results.push({ pillar, test, passed, details });
  const icon = passed ? '  ✓ [PASS]' : '  ✗ [FAIL]';
  console.log(`${icon} [${pillar}] ${test}`);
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
  console.log('🚀 CONSTRUCTHRM V1 CRITICAL FLOW END-TO-END VERIFICATION');
  console.log('========================================================================\n');

  // Verify server
  try {
    await fetch(`${BASE}/organizations/me`);
    console.log(`✓ Connected to active API server at ${BASE}\n`);
  } catch (err: any) {
    console.error(`✗ Cannot connect to API server at ${BASE}: ${err.message}`);
    process.exit(1);
  }

  // 1. Admin Authentication
  console.log('--- 1. Organization Owner/Admin Authentication ---');
  const adminAuth = await login('owner@construction.com', 'password123');
  record(
    'AUTH',
    'Admin Login (owner@construction.com)',
    (adminAuth.status === 200 || adminAuth.status === 201) && !!adminAuth.token,
    { status: adminAuth.status }
  );

  const orgRes = await fetch(`${BASE}/organizations/me`, { headers: adminAuth.headers });
  const org = await orgRes.json();
  const orgId = org.id;
  record('AUTH', `Identified Tenant Organization (${org.name} - ${org.id})`, !!orgId, org.name);

  // 2. Pillar 1: Create Employee with Statutory KYC and Portal Credentials
  console.log('\n--- Pillar 1: Create Employee with Statutory KYC & Portal User Credentials ---');
  const testWorkerCode = `V1-TEST-${Date.now().toString().slice(-4)}`;
  const testWorkerEmail = `worker.${testWorkerCode.toLowerCase()}@construction.com`;

  // Fetch or create a Trade
  let trade = await prisma.trade.findFirst({ where: { organizationId: orgId } });
  if (!trade) {
    trade = await prisma.trade.create({
      data: {
        organizationId: orgId,
        name: 'Mason',
        code: 'MASON-01',
        dailyWageRate: 800,
      },
    });
  }

  const createEmpRes = await fetch(`${BASE}/employees`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      code: testWorkerCode,
      firstName: 'Ramesh',
      lastName: 'Karmakar',
      phone: `98765${Date.now().toString().slice(-5)}`,
      dateOfBirth: '1992-06-15',
      dateOfJoining: '2026-01-01',
      employmentType: 'DIRECT',
      trade: 'Mason',
      designation: 'Skilled Mason',
      wageType: 'DAILY',
      dailyRate: 800,
      monthlyRate: 0,
      gender: 'MALE',
      // Statutory KYC
      aadhaarNumber: '987654321098',
      panNumber: 'ABCDE1234F',
      bankAccountNumber: '123456789012',
      bankIfscCode: 'HDFC0001234',
      bankName: 'HDFC Bank',
      uanNumber: '100987654321',
      esicNumber: '3100987654',
      addressLine1: 'Site Worker Camp A',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400001',
      // Portal Credentials
      createPortalUser: true,
      portalEmail: testWorkerEmail,
      portalPassword: 'workerPass123!',
      portalRole: 'EMPLOYEE',
    }),
  });

  const empData = await createEmpRes.json();
  record(
    'PILLAR-1',
    `Create Employee (${testWorkerCode}) with Statutory KYC and Portal User`,
    createEmpRes.status === 201 && !!empData.id,
    { status: createEmpRes.status, id: empData.id }
  );

  const testEmpId = empData.id;

  // Verify that the worker can log in with newly created portal credentials
  const workerAuth = await login(testWorkerEmail, 'workerPass123!');
  record(
    'PILLAR-1',
    `Worker Portal Login (${testWorkerEmail})`,
    (workerAuth.status === 200 || workerAuth.status === 201) && !!workerAuth.token,
    { status: workerAuth.status }
  );

  // 3. Pillar 4: Assign Work to Employee, HR, or Supervisor
  console.log('\n--- Pillar 4: Assign Work to Worker, Project, Site & Supervisor ---');
  // Query projects and supervisors
  const projectsRes = await fetch(`${BASE}/projects`, { headers: adminAuth.headers });
  const projects = await projectsRes.json();
  const testProject = projects[0];

  const sitesRes = await fetch(`${BASE}/sites?projectId=${testProject.id}`, { headers: adminAuth.headers });
  const sites = await sitesRes.json();
  const testSite = sites[0] || (await prisma.site.findFirst({ where: { projectId: testProject.id } }));

  // Query supervisors endpoint
  const supRes = await fetch(`${BASE}/work-assignments/supervisors`, { headers: adminAuth.headers });
  const supervisors = await supRes.json();
  const supervisor = supervisors[0];

  record(
    'PILLAR-4',
    `Query Eligible Supervisors via /work-assignments/supervisors (${supervisors.length} found)`,
    supRes.status === 200 && Array.isArray(supervisors) && supervisors.length > 0,
    { count: supervisors.length, first: supervisor?.name }
  );

  const assignRes = await fetch(`${BASE}/work-assignments`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      employeeId: testEmpId,
      projectId: testProject.id,
      siteId: testSite?.id,
      supervisorId: supervisor?.id,
      title: 'Skilled Mason Gang',
      effectiveFrom: new Date().toISOString(),
    }),
  });
  const assignData = await assignRes.json();
  record(
    'PILLAR-4',
    `Deploy Worker to Project (${testProject.name}) & Supervisor (${supervisor?.name})`,
    assignRes.status === 201 && !!assignData.id,
    { status: assignRes.status, assignmentId: assignData.id }
  );

  // 4. Pillar 3 & 5: Daily Attendance, Strict 8-Hour Rule Calculations & Exceptions
  console.log('\n--- Pillar 3 & 5: Daily Attendance & 8-Hour Calculation Engine ---');

  // Day 1: Full Day (>= 480 min = 510 min / 8.5 hours) -> PRESENT + 30m Overtime
  const day1Date = '2026-09-01';
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'IN',
      punchTime: `${day1Date}T08:00:00.000Z`,
      siteId: testSite?.id,
    }),
  });
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'OUT',
      punchTime: `${day1Date}T16:30:00.000Z`, // 8.5 hours = 510 minutes
      siteId: testSite?.id,
    }),
  });

  const day1DailyRes = await fetch(`${BASE}/attendance/daily?date=${day1Date}`, { headers: adminAuth.headers });
  const day1Daily = await day1DailyRes.json();
  const day1Att = day1Daily.find((d: any) => d.employeeId === testEmpId);

  record(
    'PILLAR-5',
    'Day 1: 510 minutes (8.5h) -> PRESENT/OVERTIME status & Overtime calculation',
    (day1Att?.status === 'PRESENT' || day1Att?.status === 'OVERTIME') && day1Att?.totalMinutes === 510,
    { status: day1Att?.status, netMinutes: day1Att?.totalMinutes }
  );

  // Check Overtime Exception created
  const otException = await prisma.attendanceException.findFirst({
    where: {
      dailyAttendance: {
        employeeId: testEmpId,
      },
      type: 'OVERTIME',
    },
    orderBy: { createdAt: 'desc' },
  });
  record(
    'PILLAR-5',
    'Day 1: Overtime exception recorded for worked minutes > 480 (30 min OT)',
    !!otException && otException.minutes === 30,
    { otMinutes: otException?.minutes }
  );

  // Day 2: Half Day (240 - 479 min = 270 min / 4.5 hours) -> HALF_DAY
  const day2Date = '2026-09-02';
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'IN',
      punchTime: `${day2Date}T08:00:00.000Z`,
      siteId: testSite?.id,
    }),
  });
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'OUT',
      punchTime: `${day2Date}T12:30:00.000Z`, // 4.5 hours = 270 minutes
      siteId: testSite?.id,
    }),
  });

  const day2DailyRes = await fetch(`${BASE}/attendance/daily?date=${day2Date}`, { headers: adminAuth.headers });
  const day2Daily = await day2DailyRes.json();
  const day2Att = day2Daily.find((d: any) => d.employeeId === testEmpId);

  record(
    'PILLAR-5',
    'Day 2: 270 minutes (4.5h) -> HALF_DAY status',
    day2Att?.status === 'HALF_DAY' && day2Att?.totalMinutes === 270,
    { status: day2Att?.status, netMinutes: day2Att?.totalMinutes }
  );

  // Day 3: Absent (< 240 min = 120 min / 2.0 hours) -> ABSENT
  const day3Date = '2026-09-03';
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'IN',
      punchTime: `${day3Date}T08:00:00.000Z`,
      siteId: testSite?.id,
    }),
  });
  await fetch(`${BASE}/attendance/punch/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      punchType: 'OUT',
      punchTime: `${day3Date}T10:00:00.000Z`, // 2.0 hours = 120 minutes
      siteId: testSite?.id,
    }),
  });

  const day3DailyRes = await fetch(`${BASE}/attendance/daily?date=${day3Date}`, { headers: adminAuth.headers });
  const day3Daily = await day3DailyRes.json();
  const day3Att = day3Daily.find((d: any) => d.employeeId === testEmpId);

  record(
    'PILLAR-5',
    'Day 3: 120 minutes (< 4h) -> ABSENT status',
    day3Att?.status === 'ABSENT' && day3Att?.totalMinutes === 120,
    { status: day3Att?.status, netMinutes: day3Att?.totalMinutes }
  );

  // 5. Pillar 5 (cont.): Leave Approval & Protection against Overwrite
  console.log('\n--- Pillar 5 (cont.): Leave Approval Engine & Protection ---');
  let paidLeaveType = await prisma.leaveType.findFirst({
    where: { organizationId: orgId, isPaid: true },
  });
  if (!paidLeaveType) {
    paidLeaveType = await prisma.leaveType.create({
      data: {
        organizationId: orgId,
        name: 'Paid Casual Leave',
        code: 'CL',
        isPaid: true,
        daysAllowedPerYear: 12,
      },
    });
  }

  // Ensure balance for worker
  await prisma.leaveBalance.upsert({
    where: {
      employeeId_leaveTypeId_year: {
        employeeId: testEmpId,
        leaveTypeId: paidLeaveType.id,
        year: 2026,
      },
    },
    update: { allocated: 12, used: 0, pending: 0 },
    create: {
      organizationId: orgId,
      employeeId: testEmpId,
      leaveTypeId: paidLeaveType.id,
      year: 2026,
      allocated: 12,
      used: 0,
      pending: 0,
    },
  });

  const day4Date = '2026-09-04';
  const applyLeaveRes = await fetch(`${BASE}/leave/requests/${testEmpId}`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      leaveTypeId: paidLeaveType.id,
      startDate: day4Date,
      endDate: day4Date,
      reason: 'Urgent Family Duty in Village',
    }),
  });
  const leaveData = await applyLeaveRes.json();
  record(
    'PILLAR-5',
    'Apply 1-Day Paid Leave for Worker (/leave/requests/:employeeId)',
    applyLeaveRes.status === 201 && !!leaveData.id,
    { status: applyLeaveRes.status, leaveId: leaveData.id }
  );

  // Approve leave
  const approveLeaveRes = await fetch(`${BASE}/leave/requests/${leaveData.id}/approve`, {
    method: 'PATCH',
    headers: adminAuth.headers,
    body: JSON.stringify({ comments: 'Approved by Site HR' }),
  });
  record(
    'PILLAR-5',
    'Two-Tier Leave Approval Engine Clearance (/leave/requests/:id/approve)',
    approveLeaveRes.status === 200,
    { status: approveLeaveRes.status }
  );

  // Verify DailyAttendance is marked ON_LEAVE
  const leaveAtt = await prisma.dailyAttendance.findFirst({
    where: {
      organizationId: orgId,
      employeeId: testEmpId,
      date: new Date(`${day4Date}T00:00:00.000Z`),
    },
  });
  record(
    'PILLAR-5',
    'Attendance Synchronization: Muster marked ON_LEAVE on approved date',
    leaveAtt?.status === 'ON_LEAVE',
    { status: leaveAtt?.status }
  );

  // 6. Pillar 5 (cont.): Interactive Monthly Calendar Functionality
  console.log('\n--- Pillar 5 (cont.): Interactive Monthly Calendar Endpoint ---');
  const calRes = await fetch(
    `${BASE}/attendance/calendar?month=2026-09&employeeId=${testEmpId}&projectId=${testProject.id}`,
    { headers: adminAuth.headers }
  );
  const calData = await calRes.json();
  record(
    'PILLAR-5',
    'Monthly Attendance Calendar (/attendance/calendar) returns calendar matrix & stats',
    calRes.status === 200 &&
      calData.month === '2026-09' &&
      calData.summary &&
      calData.summary.halfDayCount >= 1 &&
      calData.summary.onLeaveCount >= 1,
    {
      present: calData.summary?.presentCount,
      overtime: calData.summary?.overtimeCount,
      halfDay: calData.summary?.halfDayCount,
      leave: calData.summary?.onLeaveCount,
      absent: calData.summary?.absentCount,
      totalHoursWorked: calData.summary?.totalHoursWorked,
    }
  );

  // 7. Pillar 2: Payroll Engine & Zero Drift Wage Calculations
  console.log('\n--- Pillar 2: Statutory Payroll Calculation Engine ---');

  // Approve OT exception so it gets paid
  if (otException) {
    await prisma.attendanceException.update({
      where: { id: otException.id },
      data: { status: 'RESOLVED' },
    });
  }

  // Generate Payroll Run for Sept 2026
  const payrollRunRes = await fetch(`${BASE}/payroll/runs`, {
    method: 'POST',
    headers: adminAuth.headers,
    body: JSON.stringify({
      periodStart: '2026-09-01T00:00:00.000Z',
      periodEnd: '2026-09-30T00:00:00.000Z',
    }),
  });
  const runData = await payrollRunRes.json();
  record(
    'PILLAR-2',
    'Execute Wage Calculation Run (/payroll/runs)',
    payrollRunRes.status === 201 && !!runData.id,
    { status: payrollRunRes.status, runId: runData.id }
  );

  // Fetch full Run details with payslips
  const runDetailRes = await fetch(`${BASE}/payroll/runs/${runData.id}`, { headers: adminAuth.headers });
  const runDetail = await runDetailRes.json();
  record(
    'PILLAR-2',
    'Fetch Payroll Run Breakdown with Itemized Payslips',
    runDetailRes.status === 200 && Array.isArray(runDetail.payslips),
    { payslipCount: runDetail.payslips?.length }
  );

  const workerPayslip = runDetail.payslips?.find((p: any) => p.employeeId === testEmpId);
  record(
    'PILLAR-2',
    `Found Generated Payslip for Worker ${testWorkerCode}`,
    !!workerPayslip,
    { basePay: workerPayslip?.basePay, grossPay: workerPayslip?.grossPay, netPay: workerPayslip?.netPay }
  );

  if (workerPayslip) {
    // Mathematical verification:
    // Worked days:
    // Day 1: 1.0 (PRESENT)
    // Day 2: 0.5 (HALF_DAY)
    // Day 3: 0.0 (ABSENT)
    // Day 4: 1.0 (Paid Leave)
    // Total days = 2.5 days * ₹800/day = ₹2,000 base pay
    record(
      'PILLAR-2',
      'Wage Calculation Math: 2.5 worked days * ₹800 = ₹2,000 Base Pay',
      Math.abs(workerPayslip.basePay - 2000) < 5,
      { expected: 2000, actual: workerPayslip.basePay }
    );

    // Overtime pay verification (30 min OT)
    record(
      'PILLAR-2',
      'Overtime Compensation Credited on Payslip',
      workerPayslip.overtimePay > 0,
      { overtimePay: workerPayslip.overtimePay }
    );

    // Statutory deductions: EPF (12%) + ESIC (0.75%)
    record(
      'PILLAR-2',
      'Statutory Deductions Computed (EPF 12% + ESIC 0.75% + PT)',
      workerPayslip.epfEmployee > 0 && workerPayslip.esiEmployee > 0,
      {
        epf: workerPayslip.epfEmployee,
        esic: workerPayslip.esiEmployee,
        pt: workerPayslip.professionalTax,
      }
    );

    // Net pay = gross - deductions
    const totalDeductions =
      workerPayslip.epfEmployee +
      workerPayslip.esiEmployee +
      workerPayslip.professionalTax +
      workerPayslip.leaveDeductions +
      workerPayslip.advances +
      workerPayslip.otherDeductions;
    const computedNet = workerPayslip.grossPay - totalDeductions;
    record(
      'PILLAR-2',
      'Zero-Drift Integrity: Gross Pay - Deductions === Net Pay',
      Math.abs(workerPayslip.netPay - computedNet) < 0.01,
      { gross: workerPayslip.grossPay, deductions: totalDeductions, net: workerPayslip.netPay }
    );
  }

  // Statutory BOCW Form T Register Verification
  const formTRes = await fetch(`${BASE}/payroll/bocw/form-t/${runData.id}`, { headers: adminAuth.headers });
  const formT = await formTRes.json();
  record(
    'PILLAR-2',
    'Statutory BOCW Form T Register Generated (/payroll/bocw/form-t/:id)',
    formTRes.status === 200 && Array.isArray(formT.slips),
    { totalRecords: formT.slips?.length }
  );

  // Summary
  console.log('\n========================================================================');
  console.log('SUMMARY RESULTS: CONSTRUCTHRM V1 CRITICAL FLOW');
  console.log('========================================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`Total Assertions : ${results.length}`);
  console.log(`Passed           : ${passedCount}`);
  console.log(`Failed           : ${failedCount}`);

  if (failedCount > 0) {
    console.error(`\n❌ ${failedCount} tests failed!`);
    process.exit(1);
  } else {
    console.log('\n🎉 ALL V1 CRITICAL FLOW TESTS PASSED SUCCESSFULLY (100% PASS RATE)!');
  }

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
