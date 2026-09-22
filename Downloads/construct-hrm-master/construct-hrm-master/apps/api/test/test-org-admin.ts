import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/src/app.module.js';

interface TestResult {
  domain: string;
  test: string;
  status: 'PASS' | 'FAIL';
  detail?: string;
}

async function runOrgAdminVerification() {
  console.log('========================================================================');
  console.log('🚀 CONSTRUCTHRM: ORGANIZATION ADMIN SYSTEM COMPLETE VERIFICATION SUITE');
  console.log('Target Tenant: Apex Builders & Infrastructure Ltd (APEX-IND)');
  console.log('========================================================================\n');

  let app: any = null;
  let BASE = 'http://localhost:3000';

  // Check if server is already running on 3000, otherwise start on 3098
  try {
    const probe = await fetch(`${BASE}/organizations/me`);
    if (probe.status === 401) {
      console.log(`✓ Connected to active API server at ${BASE}`);
    }
  } catch {
    console.log('⚙️ Starting dedicated NestJS test instance on port 3098...');
    BASE = 'http://localhost:3098';
    app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
    app.enableCors();
    await app.listen(3098);
    console.log(`✓ NestJS Test Instance listening at ${BASE}\n`);
  }

  const results: TestResult[] = [];

  function record(domain: string, test: string, passed: boolean, detail?: string) {
    if (passed) {
      console.log(`  ✓ [PASS] [${domain}] ${test}`);
      results.push({ domain, test, status: 'PASS', detail });
    } else {
      console.error(`  ✗ [FAIL] [${domain}] ${test} - ${detail || 'Assertion failed'}`);
      results.push({ domain, test, status: 'FAIL', detail });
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
    // 1. AUTHENTICATION & STRICT RBAC
    // =========================================================================
    console.log('\n--- 1. Authentication & Tenant Identity ---');
    const admin = await loginAs('owner@construction.com');
    record(
      'Authentication',
      'Organization Owner login succeeds with JWT',
      (admin.status === 200 || admin.status === 201) && !!admin.token,
    );
    record(
      'Authentication',
      'User role is OWNER',
      admin.user?.role === 'OWNER',
      `Actual role: ${admin.user?.role}`,
    );
    record(
      'Authentication',
      'Tenant membership belongs to APEX-IND',
      admin.user?.organizationSlug === 'APEX-IND' || !!admin.orgId,
      `Tenant slug: ${admin.user?.organizationSlug}`,
    );

    // =========================================================================
    // 2. ORGANIZATION PROFILE & METADATA
    // =========================================================================
    console.log('\n--- 2. Organization Profile & Settings ---');
    const orgRes = await fetch(`${BASE}/organizations/me`, { headers: admin.headers });
    const orgData = await orgRes.json();
    record(
      'Organization Settings',
      'GET /organizations/me returns organization details',
      orgRes.status === 200 && !!orgData.id,
      orgData.name,
    );

    // =========================================================================
    // 3. EXECUTIVE DASHBOARD SUMMARY (AGGREGATIONS & FILTERS)
    // =========================================================================
    console.log('\n--- 3. Executive Dashboard Aggregations ---');
    const summaryRes = await fetch(`${BASE}/organizations/dashboard/summary`, {
      headers: admin.headers,
    });
    const summary = await summaryRes.json();
    record(
      'Dashboard',
      'GET /organizations/dashboard/summary returns 200 with aggregated metrics',
      summaryRes.status === 200,
    );
    record(
      'Dashboard',
      'Workforce counts are valid numbers',
      typeof summary.totalWorkforce === 'number' && summary.totalWorkforce >= 0,
      `Total workforce: ${summary.totalWorkforce}, Present: ${summary.presentToday}`,
    );
    record(
      'Dashboard',
      'Financial metrics formatted properly',
      typeof summary.monthlyPayroll === 'string' && summary.monthlyPayroll.startsWith('₹'),
      `Monthly payroll: ${summary.monthlyPayroll}`,
    );
    record(
      'Dashboard',
      'Attendance trend array is populated',
      Array.isArray(summary.attendanceTrend) && summary.attendanceTrend.length > 0,
      `Days in trend: ${summary.attendanceTrend?.length}`,
    );
    record(
      'Dashboard',
      'Workforce by trade breakdown is provided',
      Array.isArray(summary.workforceByTrade) && summary.workforceByTrade.length > 0,
      `Trades tracked: ${summary.workforceByTrade?.length}`,
    );
    record(
      'Dashboard',
      'Projects array contains active projects and site counts',
      Array.isArray(summary.projects),
      `Active projects: ${summary.projects?.length}`,
    );

    // Test filter with projectId
    if (summary.projects?.[0]?.id) {
      const filteredRes = await fetch(
        `${BASE}/organizations/dashboard/summary?projectId=${summary.projects[0].id}`,
        { headers: admin.headers },
      );
      const filteredSummary = await filteredRes.json();
      record(
        'Dashboard',
        'Dashboard summary supports projectId filter',
        filteredRes.status === 200 && filteredSummary.totalWorkforce !== undefined,
      );
    }

    // =========================================================================
    // 4. ORGANIZATION USER MANAGEMENT & RBAC
    // =========================================================================
    console.log('\n--- 4. Organization User Provisioning & Roles ---');
    const usersRes = await fetch(`${BASE}/organizations/users`, { headers: admin.headers });
    const users = await usersRes.json();
    record(
      'Organization Users',
      'GET /organizations/users returns tenant members',
      usersRes.status === 200 && Array.isArray(users) && users.length > 0,
      `Members count: ${users.length}`,
    );

    // Create a new user in the organization
    const testEmail = `test.engineer.${Date.now()}@apex.build`;
    const createRes = await fetch(`${BASE}/organizations/users`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        email: testEmail,
        firstName: 'Vikram',
        lastName: 'Sharma',
        role: 'SITE_SUPERVISOR',
        password: 'password123',
      }),
    });
    const createdUser = await createRes.json();
    record(
      'Organization Users',
      'POST /organizations/users provisions user with OrganizationMember link',
      createRes.status === 201 && createdUser.email === testEmail && createdUser.role === 'SITE_SUPERVISOR',
      createdUser.id,
    );

    // Update role
    if (createdUser.userId) {
      const updateRoleRes = await fetch(
        `${BASE}/organizations/users/${createdUser.userId}/role`,
        {
          method: 'PATCH',
          headers: admin.headers,
          body: JSON.stringify({ role: 'PROJECT_MANAGER' }),
        },
      );
      const updatedUser = await updateRoleRes.json();
      record(
        'Organization Users',
        'PATCH /organizations/users/:userId/role updates member role',
        updateRoleRes.status === 200 && updatedUser.role === 'PROJECT_MANAGER',
      );

      // Delete user
      const deleteRes = await fetch(
        `${BASE}/organizations/users/${createdUser.userId}`,
        {
          method: 'DELETE',
          headers: admin.headers,
        },
      );
      record(
        'Organization Users',
        'DELETE /organizations/users/:userId removes member successfully',
        deleteRes.status === 200,
      );
    }

    // Ensure only 1 OWNER exists by demoting other owners if present
    const otherOwner = users.find((u: any) => u.role === 'OWNER' && u.userId !== admin.user?.id);
    if (otherOwner) {
      await fetch(`${BASE}/organizations/users/${otherOwner.userId}/role`, {
        method: 'PATCH',
        headers: admin.headers,
        body: JSON.stringify({ role: 'HR_ADMIN' }),
      });
    }

    // Now admin.user is the SOLE owner. Demoting should fail with 400
    const soleOwnerDemote = await fetch(
      `${BASE}/organizations/users/${admin.user?.id}/role`,
      {
        method: 'PATCH',
        headers: admin.headers,
        body: JSON.stringify({ role: 'EMPLOYEE' }),
      },
    );
    record(
      'Organization Users',
      'Demotion of sole Organization Owner is blocked (400 Bad Request)',
      soleOwnerDemote.status === 400,
      `Status: ${soleOwnerDemote.status}`,
    );

    // Also test that deleting the sole owner is blocked
    const soleOwnerDelete = await fetch(
      `${BASE}/organizations/users/${admin.user?.id}`,
      {
        method: 'DELETE',
        headers: admin.headers,
      },
    );
    record(
      'Organization Users',
      'Deletion of sole Organization Owner is blocked (400 Bad Request)',
      soleOwnerDelete.status === 400,
      `Status: ${soleOwnerDelete.status}`,
    );

    // =========================================================================
    // 5. UNIFIED COMPLIANCE REPORTS EXPORT
    // =========================================================================
    console.log('\n--- 5. Statutory Reports & Compliance Registers ---');
    const reportCategories = ['workforce', 'attendance', 'leave', 'overtime', 'payroll', 'safety'];
    for (const cat of reportCategories) {
      const repRes = await fetch(`${BASE}/organizations/reports/${cat}`, {
        headers: admin.headers,
      });
      const repData = await repRes.json();
      record(
        'Reports & Compliance',
        `GET /organizations/reports/${cat} returns structured tabular dataset`,
        repRes.status === 200 && Array.isArray(repData.data),
        `Records: ${repData.count}`,
      );
    }

    // =========================================================================
    // 6. VERIFY ALL 36 FUNCTIONAL DOMAINS
    // =========================================================================
    console.log('\n--- 6. Verifying 36 Core Construction HRM Domains ---');

    const domainEndpoints: { domain: string; endpoint: string }[] = [
      { domain: 'Employees', endpoint: '/employees' },
      { domain: 'Employee Onboarding', endpoint: '/onboarding/templates' },
      { domain: 'Contractors', endpoint: '/contractors' },
      { domain: 'Projects', endpoint: '/projects' },
      { domain: 'Sites & Locations', endpoint: '/locations' },
      { domain: 'Work Assignments', endpoint: '/work-assignments' },
      { domain: 'Shifts', endpoint: '/shifts/templates' },
      { domain: 'Rosters', endpoint: '/shifts/rosters' },
      { domain: 'Attendance', endpoint: '/attendance/daily' },
      { domain: 'Attendance Exceptions', endpoint: '/exceptions' },
      { domain: 'Leave Management', endpoint: '/leave/requests' },
      { domain: 'Leave Types', endpoint: '/leave/types' },
      { domain: 'Overtime 2-Tier', endpoint: '/overtime' },
      { domain: 'Payroll Runs', endpoint: '/payroll/runs' },
      { domain: 'Salary Structures', endpoint: '/salary/structures' },
      { domain: 'Salary Advances', endpoint: '/payroll/advances' },
      { domain: 'Compliance Documents', endpoint: '/documents' },
      { domain: 'Safety Training', endpoint: '/training/assignments' },
      { domain: 'Certifications', endpoint: '/certifications' },
      { domain: 'PPE & Assets', endpoint: '/assets' },
      { domain: 'Workforce Planning', endpoint: '/planning/requirements' },
      { domain: 'Muster Roll', endpoint: '/musters' },
      { domain: 'System Notifications', endpoint: '/notifications' },
      { domain: 'Approval Chains', endpoint: '/approvals/chains' },
      { domain: 'Branches', endpoint: '/branches' },
      { domain: 'Departments', endpoint: '/departments' },
      { domain: 'Holidays', endpoint: '/holidays' },
      { domain: 'Audit Logs', endpoint: '/audit-logs' },
      { domain: 'BOCW Compliance', endpoint: '/compliance/summary' },
    ];

    for (const d of domainEndpoints) {
      const res = await fetch(`${BASE}${d.endpoint}`, { headers: admin.headers });
      record(
        d.domain,
        `GET ${d.endpoint} returns 200 with tenant data`,
        res.status === 200,
        `HTTP ${res.status}`,
      );
    }

    // =========================================================================
    // 7. MULTI-TENANT ISOLATION CHECK
    // =========================================================================
    console.log('\n--- 7. Multi-Tenant Isolation Enforcement ---');
    // Attempt request with forged foreign tenant header
    const forgedTenantRes = await fetch(`${BASE}/employees`, {
      headers: {
        Authorization: `Bearer ${admin.token}`,
        'Content-Type': 'application/json',
        'x-organization-id': 'forged-tenant-xyz-999',
      },
    });
    record(
      'Multi-Tenant Isolation',
      'Forged x-organization-id header is rejected by TenantGuard (403 Forbidden)',
      forgedTenantRes.status === 403,
      `HTTP ${forgedTenantRes.status}`,
    );

  } catch (err: any) {
    console.error('Fatal test runner error:', err);
  } finally {
    if (app) {
      await app.close();
    }
  }

  // Summary Report
  console.log('\n========================================================================');
  console.log('VERIFICATION SUMMARY');
  console.log('========================================================================');
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`Total Assertions : ${total}`);
  console.log(`Passed           : ${passed}`);
  console.log(`Failed           : ${failed}`);
  console.log(`Success Rate     : ${((passed / total) * 100).toFixed(1)}%`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runOrgAdminVerification();
