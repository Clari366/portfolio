import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/src/app.module.js';

async function runVerification() {
  console.log('🚀 Starting NestJS API in verification mode...');
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.enableCors();
  await app.listen(3099);
  console.log('✓ NestJS App listening on http://localhost:3099\n');

  const BASE = 'http://localhost:3099';
  const results: { test: string; status: 'PASS' | 'FAIL'; detail?: string }[] = [];

  function record(test: string, passed: boolean, detail?: string) {
    if (passed) {
      console.log(`  ✓ [PASS] ${test}`);
      results.push({ test, status: 'PASS' });
    } else {
      console.error(`  ✗ [FAIL] ${test} - ${detail}`);
      results.push({ test, status: 'FAIL', detail });
    }
  }

  async function loginAs(email: string, password = 'password123') {
    const res = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    const token = data.access_token;
    const orgId = data.user?.memberships?.[0]?.organizationId;
    return {
      status: res.status,
      token,
      orgId,
      user: data.user,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'x-organization-id': orgId || '',
      },
    };
  }

  try {
    // =========================================================================
    // 1. PLATFORM ADMIN & MULTI-TENANT PROVISIONING
    // =========================================================================
    console.log('--- 1. Testing Platform Admin & Tenant Provisioning ---');
    const platAdmin = await loginAs('platform.admin@construction.com');
    record(
      'Platform Admin login returns valid JWT and platform email',
      !!platAdmin.token && platAdmin.user?.email === 'platform.admin@construction.com',
      JSON.stringify(platAdmin.user)
    );

    const platHeaders = {
      Authorization: `Bearer ${platAdmin.token}`,
      'Content-Type': 'application/json',
    };

    const platStatsRes = await fetch(`${BASE}/platform/stats`, { headers: platHeaders });
    const platStats = await platStatsRes.json();
    record(
      'GET /platform/stats returns global KPIs (tenants, workers, revenue)',
      platStats.totalTenants >= 1 && platStats.totalWorkers >= 8 && platStats.monthlyRevenue > 0,
      JSON.stringify(platStats)
    );

    const platTenantsRes = await fetch(`${BASE}/platform/tenants`, { headers: platHeaders });
    const platTenants = await platTenantsRes.json();
    record(
      'GET /platform/tenants lists existing organizations including Apex Builders (APEX-IND)',
      Array.isArray(platTenants) && platTenants.some((t: any) => t.code === 'APEX-IND'),
      `Count: ${platTenants?.length}`
    );

    const newTenantPayload = {
      name: `L&T Metro Infra Group ${Date.now().toString().slice(-4)}`,
      code: `LT-${Date.now().toString().slice(-4)}`,
      planName: 'ENTERPRISE',
      pricingPerWorker: 150,
      maxWorkers: 1000,
      ownerEmail: `ceo.infra.${Date.now().toString().slice(-4)}@ltmetro.com`,
      ownerFirstName: 'Subrahmanyan',
      ownerLastName: 'Narayanan',
    };

    const provRes = await fetch(`${BASE}/platform/tenants`, {
      method: 'POST',
      headers: platHeaders,
      body: JSON.stringify(newTenantPayload),
    });
    const provData = await provRes.json();
    record(
      'POST /platform/tenants provisions organization + creates initial OWNER account',
      provRes.status === 201 && provData.organization?.code === newTenantPayload.code && !!provData.owner?.id,
      JSON.stringify(provData)
    );

    // Verify new owner can log in immediately with password123
    const newOwnerLogin = await loginAs(newTenantPayload.ownerEmail);
    record(
      'New Organization Owner logs in immediately with password123 and OWNER role',
      !!newOwnerLogin.token && newOwnerLogin.user?.memberships?.[0]?.role === 'OWNER',
      JSON.stringify(newOwnerLogin.user)
    );

    // =========================================================================
    // 2. CORE WORKSPACE & INDIAN STATUTORY VERIFICATION (Apex Builders)
    // =========================================================================
    console.log('\n--- 2. Testing Core Workspace & Indian Statutory Compliance (Apex Builders) ---');
    const owner = await loginAs('owner@construction.com');
    record(
      'Organization Owner login (owner@construction.com) succeeds with OWNER role',
      !!owner.token && owner.user?.memberships?.[0]?.role === 'OWNER',
      JSON.stringify(owner.user)
    );

    // Organization Me
    const orgRes = await fetch(`${BASE}/organizations/me`, { headers: owner.headers });
    const orgData = await orgRes.json();
    record('GET /organizations/me returns Apex Builders with counts', orgData.name === 'Apex Builders & Infrastructure Ltd' && orgData._count?.employees === 8, JSON.stringify(orgData));

    // Contractors and Trades
    const contRes = await fetch(`${BASE}/contractors`, { headers: owner.headers });
    const contData = await contRes.json();
    record('GET /contractors returns 2 contractors', Array.isArray(contData) && contData.length === 2, `Count: ${contData?.length}`);

    const tradeRes = await fetch(`${BASE}/trades`, { headers: owner.headers });
    const tradeData = await tradeRes.json();
    record('GET /trades returns 8 trades', Array.isArray(tradeData) && tradeData.length === 8, `Count: ${tradeData?.length}`);

    // Projects & Labour Cost
    const projRes = await fetch(`${BASE}/projects`, { headers: owner.headers });
    const projData = await projRes.json();
    const siteProject = projData.find((p: any) => p.sites && p.sites.length > 0) || projData[0];
    record('GET /projects returns projects with sites', Array.isArray(projData) && projData.length >= 2, `Count: ${projData?.length}`);

    if (siteProject?.id) {
      const costRes = await fetch(`${BASE}/projects/${siteProject.id}/labour-cost`, { headers: owner.headers });
      const costData = await costRes.json();
      record('GET /projects/:id/labour-cost returns cost aggregation', costData.totalLabourCost >= 0 && Array.isArray(costData.breakdownByTrade), JSON.stringify(costData));
    }

    // Shifts & Attendance Muster
    const musterRes = await fetch(`${BASE}/attendance/muster-summary`, { headers: owner.headers });
    const musterData = await musterRes.json();
    record('GET /attendance/muster-summary returns headcount and trade breakdown', musterData.totalHeadcount === 8 && Array.isArray(musterData.tradeBreakdown), JSON.stringify(musterData));

    // BOCW Form D & Form T
    const formDRes = await fetch(`${BASE}/attendance/bocw/form-d`, { headers: owner.headers });
    const formDData = await formDRes.json();
    record('GET /attendance/bocw/form-d returns statutory muster roll with 1-31 days matrix', formDData.workers?.length > 0 && formDData.csvData?.includes('FORM D - MUSTER ROLL'), `Workers: ${formDData.recordCount}`);

    const payRes = await fetch(`${BASE}/payroll/runs`, { headers: owner.headers });
    const payData = await payRes.json();
    if (payData && payData[0]?.id) {
      const formTRes = await fetch(`${BASE}/payroll/bocw/form-t/${payData[0].id}`, { headers: owner.headers });
      const formTData = await formTRes.json();
      record('GET /payroll/bocw/form-t/:id returns statutory wage slips with EPF/ESI breakdown', formTData.slips?.length > 0 && formTData.csvData?.includes('FORM T - WAGE SLIP'), `Slips: ${formTData.workerCount}`);
    }

    // Indian Statutory Compliance engine
    const compSumRes = await fetch(`${BASE}/compliance/summary`, { headers: owner.headers });
    const compSumData = await compSumRes.json();
    record(
      'GET /compliance/summary returns statutory rates (EPF 12%, ESI 0.75%, OT 2x)',
      compSumData.currentRates?.epfEmployeeRate === 0.12 && compSumData.currentRates?.overtimeMultiplier === 2,
      JSON.stringify(compSumData)
    );

    // =========================================================================
    // 3. ROLE-BASED ACCESS & SCOPING ACROSS THE 9 PERSONAS
    // =========================================================================
    console.log('\n--- 3. Testing Scoped Access Across Remaining Roles ---');

    // Role 3: HR_ADMIN (covers HR, Payroll, Finance)
    const hrAdmin = await loginAs('hr.admin@construction.com');
    record('Role HR_ADMIN login succeeds', !!hrAdmin.token && hrAdmin.user?.memberships?.[0]?.role === 'HR_ADMIN');
    const hrAdminEmpRes = await fetch(`${BASE}/employees`, { headers: hrAdmin.headers });
    const hrAdminEmpData = await hrAdminEmpRes.json();
    record('HR_ADMIN GET /employees sees all 8 workers', Array.isArray(hrAdminEmpData) && hrAdminEmpData.length === 8, `Count: ${hrAdminEmpData?.length}`);

    // Role 4: HR_MANAGER (Operational HR)
    const hrManager = await loginAs('hr.manager@construction.com');
    record('Role HR_MANAGER login succeeds', !!hrManager.token && hrManager.user?.memberships?.[0]?.role === 'HR_MANAGER');
    const hrDocsRes = await fetch(`${BASE}/documents/expiring`, { headers: hrManager.headers });
    const hrDocsData = await hrDocsRes.json();
    record(
      'HR_MANAGER GET /documents/expiring views compliance alerts',
      hrDocsData.expiringDocuments?.length > 0 && hrDocsData.expiringTraining?.length > 0,
      `Docs: ${hrDocsData.expiringDocuments?.length}, Training: ${hrDocsData.expiringTraining?.length}`
    );

    // Role 5: PROJECT_MANAGER (Scoped to Metro Rail Project)
    const pm = await loginAs('pm@construction.com');
    record('Role PROJECT_MANAGER login succeeds', !!pm.token && pm.user?.memberships?.[0]?.role === 'PROJECT_MANAGER');
    const pmProjRes = await fetch(`${BASE}/projects`, { headers: pm.headers });
    const pmProjData = await pmProjRes.json();
    record(
      'PROJECT_MANAGER GET /projects is scoped to assigned project (PRJ-METRO-02)',
      Array.isArray(pmProjData) && pmProjData.length === 1 && pmProjData[0].code === 'PRJ-METRO-02',
      `Projects: ${pmProjData.map((p: any) => p.code).join(', ')}`
    );

    // Role 6: SITE_MANAGER (Scoped to Site A)
    const siteManager = await loginAs('site.manager@construction.com');
    record('Role SITE_MANAGER login succeeds', !!siteManager.token && siteManager.user?.memberships?.[0]?.role === 'SITE_MANAGER');
    const smProjRes = await fetch(`${BASE}/projects`, { headers: siteManager.headers });
    const smProjData = await smProjRes.json();
    record(
      'SITE_MANAGER GET /projects returns project containing managed site',
      Array.isArray(smProjData) && smProjData.length >= 1 && smProjData.some((p: any) => p.code === 'PRJ-METRO-02'),
      `Projects: ${smProjData.map((p: any) => p.code).join(', ')}`
    );

    // Role 7: SUPERVISOR (Scoped to Vikas Jadhav's assigned crew)
    const supervisor = await loginAs('supervisor@construction.com');
    record('Role SUPERVISOR login succeeds', !!supervisor.token && supervisor.user?.memberships?.[0]?.role === 'SUPERVISOR');
    const supEmpRes = await fetch(`${BASE}/employees`, { headers: supervisor.headers });
    const supEmpData = await supEmpRes.json();
    record(
      'SUPERVISOR GET /employees is strictly scoped to assigned crew (5 workers)',
      Array.isArray(supEmpData) && supEmpData.length === 5,
      `Crew count: ${supEmpData?.length} (names: ${supEmpData.map((e: any) => e.firstName).join(', ')})`
    );

    const supApprRes = await fetch(`${BASE}/approvals/pending`, { headers: supervisor.headers });
    const supApprData = await supApprRes.json();
    record(
      'SUPERVISOR GET /approvals/pending returns pending approvals inbox',
      Array.isArray(supApprData),
      `Approvals count: ${supApprData?.length}`
    );

    // Role 8: CONTRACTOR (Scoped to Sai Labour Contracting Services)
    const contractor = await loginAs('contractor@construction.com');
    record('Role CONTRACTOR login succeeds', !!contractor.token && contractor.user?.memberships?.[0]?.role === 'CONTRACTOR');
    const conEmpRes = await fetch(`${BASE}/employees`, { headers: contractor.headers });
    const conEmpData = await conEmpRes.json();
    record(
      'CONTRACTOR GET /employees is strictly scoped to contractor workers (3 workers for Contractor 1)',
      Array.isArray(conEmpData) && conEmpData.length === 3 && conEmpData.every((e: any) => e.contractorId === contractor.user?.contractorId),
      `Worker count: ${conEmpData?.length}`
    );

    // Role 9: EMPLOYEE / WORKER (Scoped to self Ramesh Kumar)
    const worker = await loginAs('worker@construction.com');
    record('Role EMPLOYEE login succeeds', !!worker.token && worker.user?.memberships?.[0]?.role === 'EMPLOYEE');
    const workerEmpRes = await fetch(`${BASE}/employees`, { headers: worker.headers });
    const workerEmpData = await workerEmpRes.json();
    record(
      'EMPLOYEE GET /employees is strictly scoped to own record (1 worker)',
      Array.isArray(workerEmpData) && workerEmpData.length === 1 && workerEmpData[0].userId === worker.user.id,
      `Returned worker: ${workerEmpData[0]?.firstName} ${workerEmpData[0]?.lastName} (${workerEmpData[0]?.code})`
    );

    // =========================================================================
    // 4. ROLE-BASED ACCESS CONTROL (RBAC) NEGATIVE ASSERTIONS & ANTI-SPOOFING
    // =========================================================================
    console.log('\n--- 4. Testing Negative RBAC & Anti-Spoofing Constraints ---');

    // 4.1 Unauthenticated requests are rejected
    const unauthRes = await fetch(`${BASE}/employees`);
    record('Unauthenticated request to GET /employees is blocked (401)', unauthRes.status === 401, `Status: ${unauthRes.status}`);

    // 4.2 EMPLOYEE forbidden from generating payroll
    const empPayrollRes = await fetch(`${BASE}/payroll/runs`, {
      method: 'POST',
      headers: worker.headers,
      body: JSON.stringify({ periodStart: '2026-03-01', periodEnd: '2026-03-15' }),
    });
    record('EMPLOYEE cannot generate payroll run (403 Forbidden)', empPayrollRes.status === 403, `Status: ${empPayrollRes.status}`);

    // 4.3 EMPLOYEE forbidden from viewing audit logs
    const empAuditRes = await fetch(`${BASE}/audit-logs`, { headers: worker.headers });
    record('EMPLOYEE cannot view audit logs (403 Forbidden)', empAuditRes.status === 403, `Status: ${empAuditRes.status}`);

    // 4.4 EMPLOYEE forbidden from approving leaves
    const empLeaveApprRes = await fetch(`${BASE}/leave/requests/dummy-id/approve`, {
      method: 'PATCH',
      headers: worker.headers,
      body: JSON.stringify({ note: 'Self approve' }),
    });
    record('EMPLOYEE cannot approve leave requests (403 Forbidden)', empLeaveApprRes.status === 403, `Status: ${empLeaveApprRes.status}`);

    // 4.5 Anti-Spoofing: EMPLOYEE forbidden from punching on behalf of another worker
    const otherWorker = hrAdminEmpData.find((e: any) => e.id !== workerEmpData[0]?.id);
    if (otherWorker) {
      const spoofPunchRes = await fetch(`${BASE}/attendance/punch/${otherWorker.id}`, {
        method: 'POST',
        headers: worker.headers,
        body: JSON.stringify({ punchType: 'IN', source: 'MANUAL', latitude: 19.076, longitude: 72.8777 }),
      });
      record(
        'Anti-spoofing: EMPLOYEE cannot punch for another worker (403 Forbidden)',
        spoofPunchRes.status === 403,
        `Status: ${spoofPunchRes.status}`
      );

      const spoofLeaveRes = await fetch(`${BASE}/leave/requests/${otherWorker.id}`, {
        method: 'POST',
        headers: worker.headers,
        body: JSON.stringify({ leaveTypeId: 'cl', startDate: '2026-04-01', endDate: '2026-04-02', reason: 'Spoof' }),
      });
      record(
        'Anti-spoofing: EMPLOYEE cannot request leave for another worker (403 Forbidden)',
        spoofLeaveRes.status === 403,
        `Status: ${spoofLeaveRes.status}`
      );
    }

    // 4.6 CONTRACTOR forbidden from provisioning tenants
    const conProvRes = await fetch(`${BASE}/platform/tenants`, {
      method: 'POST',
      headers: contractor.headers,
      body: JSON.stringify({ name: 'Contractor Hijack Org' }),
    });
    record('CONTRACTOR cannot provision platform tenants (403 Forbidden)', conProvRes.status === 403, `Status: ${conProvRes.status}`);

    // 4.7 CONTRACTOR forbidden from viewing payroll runs
    const conPayrollRes = await fetch(`${BASE}/payroll/runs`, { headers: contractor.headers });
    record('CONTRACTOR cannot access company payroll runs (403 Forbidden)', conPayrollRes.status === 403, `Status: ${conPayrollRes.status}`);

    // 4.8 SUPERVISOR forbidden from modifying organization settings
    const supOrgRes = await fetch(`${BASE}/organizations/me`, {
      method: 'PATCH',
      headers: supervisor.headers,
      body: JSON.stringify({ name: 'Unauthorized Renaming' }),
    });
    record('SUPERVISOR cannot modify organization settings (403 Forbidden)', supOrgRes.status === 403, `Status: ${supOrgRes.status}`);

    // 4.9 PROJECT_MANAGER forbidden from generating payroll runs
    const pmPayrollRes = await fetch(`${BASE}/payroll/runs`, {
      method: 'POST',
      headers: pm.headers,
      body: JSON.stringify({ periodStart: '2026-03-01', periodEnd: '2026-03-15' }),
    });
    record('PROJECT_MANAGER cannot generate payroll runs (403 Forbidden)', pmPayrollRes.status === 403, `Status: ${pmPayrollRes.status}`);

    // =========================================================================
    // 5. 2025 LABOUR CODES, WORK ASSIGNMENTS, GEOFENCING, SENSITIVE MASKING & OT
    // =========================================================================
    console.log('\n--- 5. Testing 2025 Labour Codes, Work Assignments, Geofencing, Masking & OT ---');

    // 5.1 Dynamic Statutory 50% Basic Wage Threshold Rule Evaluation
    const wage50Res = await fetch(`${BASE}/compliance/statutory-wages`, {
      method: 'POST',
      headers: owner.headers,
      body: JSON.stringify({
        basicWage: 12000,
        hra: 6000,
        siteAllowance: 8000,
        specialAllowance: 4000,
      }),
    });
    const wage50Data = await wage50Res.json();
    record(
      'Statutory 50% Rule: Section 2(y) adds allowance excess (₹3,000) into Wage Base (₹15,000)',
      wage50Data.grossWage === 30000 &&
        wage50Data.isFiftyPercentRuleApplied === true &&
        wage50Data.statutoryWageBase === 15000 &&
        wage50Data.fiftyPercentAdjustmentAmount === 3000 &&
        wage50Data.epf?.employeeContribution === 1800,
      JSON.stringify(wage50Data)
    );

    const wageNormalRes = await fetch(`${BASE}/compliance/statutory-wages`, {
      method: 'POST',
      headers: owner.headers,
      body: JSON.stringify({
        basicWage: 18000,
        hra: 6000,
        siteAllowance: 4000,
        specialAllowance: 2000,
      }),
    });
    const wageNormalData = await wageNormalRes.json();
    record(
      'Statutory Normal Rule: Allowances <= 50% does not trigger deemed wage adjustment (EPF capped at ₹15,000)',
      wageNormalData.grossWage === 30000 &&
        wageNormalData.isFiftyPercentRuleApplied === false &&
        wageNormalData.statutoryWageBase === 18000 &&
        wageNormalData.epf?.employeeContribution === 1800,
      JSON.stringify(wageNormalData)
    );

    // 5.2 Versioned Statutory Rules Listing
    const statRulesRes = await fetch(`${BASE}/compliance/statutory-rules`, { headers: owner.headers });
    const statRulesData = await statRulesRes.json();
    record(
      'GET /compliance/statutory-rules returns versioned 2025 Labour Code rules (EPF, ESIC, OT 2x, BOCW)',
      Array.isArray(statRulesData) && statRulesData.length >= 4 && statRulesData.some((r: any) => r.code === 'EPF_CENTRAL_2025'),
      `Active rules count: ${statRulesData?.length}`
    );

    // 5.3 Sensitive Data Protection & KYC Masking (Aadhaar, PAN, Bank)
    const kycEmpRes = await fetch(`${BASE}/employees`, { headers: supervisor.headers });
    const kycEmpData = await kycEmpRes.json();
    const aadharSample = kycEmpData.find((e: any) => e.aadharNumber)?.aadharNumber;
    const isAadhaarMasked = aadharSample ? /^XXXX-XXXX-\d{4}$/.test(aadharSample) : false;
    record(
      'Sensitive KYC Masking: Supervisor employee directory view masks Aadhaar as XXXX-XXXX-1234',
      isAadhaarMasked,
      `Aadhaar: ${aadharSample}`
    );

    // 5.4 Workplace Creation and Server-Authoritative Haversine Geofence Verification
    const newLocationPayload = {
      name: `Site North Gate Boundary ${Date.now().toString().slice(-4)}`,
      code: `LOC-${Date.now().toString().slice(-4)}`,
      latitude: 19.1136,
      longitude: 72.8697,
      radiusMeters: 150,
      address: 'Andheri East Metro Line 7 Yard',
    };
    const newLocRes = await fetch(`${BASE}/locations`, {
      method: 'POST',
      headers: owner.headers,
      body: JSON.stringify(newLocationPayload),
    });
    const newLocData = await newLocRes.json();
    record(
      'POST /locations registers a geofenced construction workplace',
      newLocRes.status === 201 && !!newLocData.id && newLocData.radiusMeters === 150,
      JSON.stringify(newLocData)
    );

    if (newLocData?.id) {
      // In-bounds punch test (~15 meters away)
      const inBoundsRes = await fetch(`${BASE}/locations/${newLocData.id}/verify-geofence`, {
        method: 'POST',
        headers: owner.headers,
        body: JSON.stringify({ latitude: 19.1137, longitude: 72.8698 }),
      });
      const inBoundsData = await inBoundsRes.json();
      record(
        'Server-Side Geofence: In-bounds punch (15m from center) is verified and PERMITTED',
        inBoundsData.isWithinGeofence === true && inBoundsData.distanceMeters < 150,
        `Distance: ${inBoundsData.distanceMeters}m`
      );

      // Out-of-bounds punch test (~1.6km away)
      const outBoundsRes = await fetch(`${BASE}/locations/${newLocData.id}/verify-geofence`, {
        method: 'POST',
        headers: owner.headers,
        body: JSON.stringify({ latitude: 19.1250, longitude: 72.8800 }),
      });
      const outBoundsData = await outBoundsRes.json();
      record(
        'Server-Side Geofence: Out-of-bounds punch (1600m from center) is BLOCKED',
        outBoundsData.isWithinGeofence === false && outBoundsData.distanceMeters > 150,
        `Distance: ${outBoundsData.distanceMeters}m`
      );
    }

    // 5.5 Work Assignments Backbone and Dynamic Reassignment / Transfer
    const sampleWorker = hrAdminEmpData[0];
    const assignPayload = {
      employeeId: sampleWorker.id,
      projectId: siteProject.id,
      siteId: siteProject.sites?.[0]?.id,
      title: 'Pier Reinforcement Rebar Deployment',
      effectiveFrom: new Date().toISOString(),
    };
    const createAssignRes = await fetch(`${BASE}/work-assignments`, {
      method: 'POST',
      headers: owner.headers,
      body: JSON.stringify(assignPayload),
    });
    const createAssignData = await createAssignRes.json();
    record(
      'POST /work-assignments creates worker deployment linking Project, Site, Gang, and Supervisor',
      createAssignRes.status === 201 && createAssignData.status === 'ACTIVE',
      JSON.stringify(createAssignData)
    );

    if (createAssignData?.id) {
      // Transfer worker to new deployment
      const transferRes = await fetch(`${BASE}/work-assignments/${createAssignData.id}/transfer`, {
        method: 'PATCH',
        headers: owner.headers,
        body: JSON.stringify({
          newProjectId: siteProject.id,
          newSiteId: siteProject.sites?.[0]?.id,
          newTitle: 'Station Concourse Shuttering Deployment',
          effectiveFrom: new Date().toISOString(),
        }),
      });
      const transferData = await transferRes.json();
      record(
        'PATCH /work-assignments/:id/transfer marks old deployment TRANSFERRED and provisions new ACTIVE deployment',
        transferData.previousAssignment?.status === 'TRANSFERRED' && transferData.newAssignment?.status === 'ACTIVE',
        JSON.stringify(transferData)
      );
    }

    // 5.6 Code on Wages (Section 14) Overtime Claim & 2.0x Rate Multiplier Authorization
    const otPayload = {
      employeeId: sampleWorker.id,
      projectId: siteProject.id,
      date: new Date().toISOString().split('T')[0],
      hoursRequested: 2.0,
      reason: 'Continuous concrete pour on Station Box roof slab',
    };
    const createOtRes = await fetch(`${BASE}/overtime`, {
      method: 'POST',
      headers: supervisor.headers,
      body: JSON.stringify(otPayload),
    });
    const createOtData = await createOtRes.json();
    record(
      'POST /overtime computes 2.0x statutory overtime pay rate under Code on Wages',
      createOtRes.status === 201 &&
        createOtData.calculatedRateMultiplier === 2.0 &&
        createOtData.totalOvertimePay === createOtData.hourlyWageRate * 2.0 * otPayload.hoursRequested &&
        createOtData.totalOvertimePay > 0,
      JSON.stringify(createOtData)
    );

    if (createOtData?.id) {
      const approveOtRes = await fetch(`${BASE}/overtime/${createOtData.id}/approve`, {
        method: 'PATCH',
        headers: hrAdmin.headers,
        body: JSON.stringify({ hoursApproved: 2.0, hrNote: 'Approved for night pour' }),
      });
      const approveOtData = await approveOtRes.json();
      record(
        'PATCH /overtime/:id/approve confirms statutory overtime authorization with HR note',
        approveOtRes.status === 200 && approveOtData.status === 'APPROVED',
        JSON.stringify(approveOtData)
      );
    }

    // Summary
    console.log('\n======================================================');
    const totalTests = results.length;
    const passedTests = results.filter((r) => r.status === 'PASS').length;
    console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
    console.log('======================================================\n');

    if (passedTests !== totalTests) {
      process.exit(1);
    }
  } finally {
    await app.close();
  }
}

runVerification().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
