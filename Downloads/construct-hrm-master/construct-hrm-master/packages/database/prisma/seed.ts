import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Precomputed bcrypt hash for 'password123'
const PASSWORD_HASH = '$2b$10$61YDg9LXWlL1CkTGaLzitOBB/cgIekWW8lKSaF2tdELtmdFHbozD2';

async function main() {
  console.log('🌱 Starting MSME BuildHRM Database Seeder (9-Role Architecture)...');

  // 1. Clean existing records in dependent order
  console.log('🧹 Cleaning existing tables...');
  try {
    await prisma.notification.deleteMany();
    await prisma.overtimeRecord.deleteMany();
    await prisma.labourCostAllocation.deleteMany();
    await prisma.payslip.deleteMany();
    await prisma.payrollRun.deleteMany();
    await prisma.advance.deleteMany();
    await prisma.approvalAction.deleteMany();
    await prisma.approvalRequest.deleteMany();
    await prisma.approvalStep.deleteMany();
    await prisma.approvalChain.deleteMany();
    await prisma.shiftSwapRequest.deleteMany();
    await prisma.attendanceException.deleteMany();
    await prisma.dailyAttendance.deleteMany();
    await prisma.timePunch.deleteMany();
    await prisma.roster.deleteMany();
    await prisma.workforceRequirement.deleteMany();
    await prisma.trainingAssignment.deleteMany();
    await prisma.trainingRecord.deleteMany();
    await prisma.document.deleteMany();
    await prisma.employeeSkill.deleteMany();
    await prisma.projectEmployee.deleteMany();
    await prisma.projectContractor.deleteMany();
    await prisma.workAssignment.deleteMany();
    await prisma.location.deleteMany();
    await prisma.zone.deleteMany();
    await prisma.site.deleteMany();
    await prisma.project.deleteMany();
    await prisma.leaveBalance.deleteMany();
    await prisma.leaveRequest.deleteMany();
    await prisma.leaveType.deleteMany();
    await prisma.shiftTemplate.deleteMany();
    await prisma.employee.deleteMany();
    await prisma.contractor.deleteMany();
    await prisma.trade.deleteMany();
    await prisma.statutoryRule.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  } catch (e) {
    console.warn('Note: Table cleanup encountered warning, continuing...', e);
  }

  // 2. Create Platform Admin (Super Admin - manages platform tenants)
  console.log('👑 Creating Platform Admin...');
  const platformAdmin = await prisma.user.create({
    data: {
      email: 'platform.admin@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Platform',
      lastName: 'SuperAdmin',
      isActive: true,
    },
  });
  console.log(`✓ Platform Admin: platform.admin@construction.com / password123`);

  // 3. Create Tenant Organization
  console.log('🏢 Creating Organization Tenant...');
  const org = await prisma.organization.create({
    data: {
      name: 'Apex Builders & Infrastructure Ltd',
      code: 'APEX-IND',
      planName: 'GROWTH',
      pricingPerWorker: 49,
      maxWorkers: 250,
      status: 'ACTIVE',
    },
  });
  console.log(`✓ Organization created: ${org.name} (Code: ${org.code})`);

  // Secondary Tenant for Platform multi-tenancy demo
  const org2 = await prisma.organization.create({
    data: {
      name: 'Shree Sai Infra Projects',
      code: 'SAI-INFRA',
      planName: 'STARTER',
      pricingPerWorker: 49,
      maxWorkers: 100,
      status: 'ACTIVE',
    },
  });
  console.log(`✓ Secondary Tenant created: ${org2.name}`);

  // 4. Create Contractor Entity first so we can link contractor user
  console.log('🏗️ Creating Labour Contractors...');
  const contractor1 = await prisma.contractor.create({
    data: {
      organizationId: org.id,
      name: 'Sai Labour Contracting Services',
      contactName: 'Ramesh Patel',
      contactPhone: '+91 98200 12345',
      status: 'ACTIVE',
    },
  });

  const contractor2 = await prisma.contractor.create({
    data: {
      organizationId: org.id,
      name: 'Metro Formwork Infra Pvt Ltd',
      contactName: 'Ankit Deshmukh',
      contactPhone: '+91 98201 67890',
      status: 'ACTIVE',
    },
  });

  // 5. Create the 8 Tenant Role Users
  console.log('👤 Creating Users for the 8 Tenant Roles...');

  // 1. Organization Owner
  const ownerUser = await prisma.user.create({
    data: {
      email: 'owner@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Vikramaditya',
      lastName: 'Singhania',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'OWNER' },
      },
    },
  });

  // Backward compatibility alias for admin@construction.com
  await prisma.user.create({
    data: {
      email: 'admin@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Vikramaditya (Admin)',
      lastName: 'Singhania',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'OWNER' },
      },
    },
  });

  // 2. HR Admin (covers HR, Payroll, and Finance)
  const hrAdminUser = await prisma.user.create({
    data: {
      email: 'hr.admin@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Ananya',
      lastName: 'Sharma',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'HR_ADMIN' },
      },
    },
  });

  // 3. HR Manager (Operational HR: Onboarding, Document Verification, L1 Leave)
  const hrManagerUser = await prisma.user.create({
    data: {
      email: 'hr.manager@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Pooja',
      lastName: 'Nair',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'HR_MANAGER' },
      },
    },
  });

  // 4. Project Manager (Assigned to Metro Rail Project)
  const pmUser = await prisma.user.create({
    data: {
      email: 'pm@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Arjun',
      lastName: 'Mehta',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'PROJECT_MANAGER' },
      },
    },
  });

  // 5. Site Manager (Assigned to Underground Station Site)
  const siteManagerUser = await prisma.user.create({
    data: {
      email: 'site.manager@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Rajesh',
      lastName: 'Bansal',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'SITE_MANAGER' },
      },
    },
  });

  // 6. Supervisor / Foreman (Direct crew overseer)
  const supervisorUser = await prisma.user.create({
    data: {
      email: 'supervisor@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Vikas',
      lastName: 'Jadhav',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'SUPERVISOR' },
      },
    },
  });

  // 7. Contractor / Vendor (Owns Sai Labour Contracting Services)
  const contractorUser = await prisma.user.create({
    data: {
      email: 'contractor@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Ramesh',
      lastName: 'Patel',
      contractorId: contractor1.id,
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'CONTRACTOR' },
      },
    },
  });

  // 8. Employee / Worker (Site worker - Bar Bender)
  const workerUser = await prisma.user.create({
    data: {
      email: 'worker@construction.com',
      passwordHash: PASSWORD_HASH,
      firstName: 'Ramesh',
      lastName: 'Kumar',
      isActive: true,
      memberships: {
        create: { organizationId: org.id, role: 'EMPLOYEE' },
      },
    },
  });

  console.log(`✓ All 9 Roles Seeded with password 'password123':`);
  console.log(`  1. Platform Admin: platform.admin@construction.com`);
  console.log(`  2. Org Owner:     owner@construction.com (alias: admin@construction.com)`);
  console.log(`  3. HR Admin:      hr.admin@construction.com (includes Payroll & Finance)`);
  console.log(`  4. HR Manager:    hr.manager@construction.com`);
  console.log(`  5. Project Mgr:   pm@construction.com`);
  console.log(`  6. Site Manager:  site.manager@construction.com`);
  console.log(`  7. Supervisor:    supervisor@construction.com`);
  console.log(`  8. Contractor:    contractor@construction.com`);
  console.log(`  9. Worker/Staff:  worker@construction.com`);

  // 6. Create Construction Trades
  console.log('🔨 Creating Construction Trades...');
  const tradeData = [
    { name: 'Mason / Bricklayer', description: 'Structural brickwork, plastering, and block masonry' },
    { name: 'Carpenter / Formwork', description: 'Shuttering, staging, scaffolding, and plywood formwork' },
    { name: 'Bar Bender / Steel Fixer', description: 'Rebar cutting, bending, and reinforcement tying' },
    { name: 'Electrician', description: 'Site electrical conduits, temporary distribution, DB panels' },
    { name: 'Plumber / Pipe Fitter', description: 'Sanitary plumbing, drainage lines, and water piping' },
    { name: 'Welder / Fabricator', description: 'Structural steel welding, tacking, and hot work' },
    { name: 'Heavy Equipment Operator', description: 'Tower crane, transit mixer, and excavator operations' },
    { name: 'General Construction Helper', description: 'Material handling, concrete pouring assist, site clean' },
  ];

  const trades: Record<string, any> = {};
  for (const t of tradeData) {
    const created = await prisma.trade.create({
      data: {
        organizationId: org.id,
        name: t.name,
        description: t.description,
      },
    });
    trades[t.name] = created;
  }

  // 7. Create Projects & Sites (linked to Project Manager & Site Manager)
  console.log('📍 Creating Projects and Sites with Manager IDs...');
  const project1 = await prisma.project.create({
    data: {
      organizationId: org.id,
      code: 'PRJ-METRO-02',
      name: 'Metro Rail Corridor Phase 2',
      status: 'ACTIVE',
      managerId: pmUser.id, // Linked to Project Manager
      startDate: new Date('2026-01-10T00:00:00Z'),
      endDate: new Date('2027-12-31T00:00:00Z'),
      sites: {
        create: [
          {
            name: 'Site A - Underground Station Box 1',
            address: 'Western Express Highway, Andheri East, Mumbai, Maharashtra 400069',
            managerId: siteManagerUser.id, // Linked to Site Manager
            latitude: 19.1136,
            longitude: 72.8697,
            radiusMeters: 300,
            zones: {
              create: [
                { name: 'Zone 1 - Main Concourse Hall' },
                { name: 'Zone 2 - Track Bed Level 1' },
                { name: 'Zone 3 - Deep Excavation Pit' },
              ],
            },
          },
        ],
      },
      contractors: {
        create: [
          { contractorId: contractor1.id },
          { contractorId: contractor2.id },
        ],
      },
    },
    include: { sites: { include: { zones: true } } },
  });

  const project2 = await prisma.project.create({
    data: {
      organizationId: org.id,
      code: 'PRJ-TOWER-01',
      name: 'Grand Apex Commercial Tower',
      status: 'ACTIVE',
      startDate: new Date('2026-02-01T00:00:00Z'),
      endDate: new Date('2027-08-30T00:00:00Z'),
      sites: {
        create: [
          {
            name: 'Site B - Tower Core Podium',
            address: 'G-Block, Bandra Kurla Complex (BKC), Mumbai, Maharashtra 400051',
            latitude: 19.066,
            longitude: 72.8687,
            radiusMeters: 250,
            zones: {
              create: [
                { name: 'Zone A - Basement B2 Parking' },
                { name: 'Zone B - Floor 14 Slab Pour' },
              ],
            },
          },
        ],
      },
      contractors: {
        create: [{ contractorId: contractor1.id }],
      },
    },
    include: { sites: { include: { zones: true } } },
  });

  const siteA = project1.sites[0];
  const siteB = project2.sites[0];
  const zone1 = siteA.zones[0];
  console.log(`✓ 2 Projects and 2 Geofenced Sites created (PM: ${pmUser.firstName}, Site Mgr: ${siteManagerUser.firstName})`);

  // 8. Create Shift Templates
  console.log('⏰ Creating Shift Templates...');
  const dayShift = await prisma.shiftTemplate.create({
    data: {
      organizationId: org.id,
      name: 'Standard Day Construction Shift (08:00 - 17:00)',
      startTime: '08:00',
      endTime: '17:00',
      gracePeriod: 15,
      lunchDuration: 60,
    },
  });

  const nightShift = await prisma.shiftTemplate.create({
    data: {
      organizationId: org.id,
      name: 'Night Concrete Pour Shift (20:00 - 05:00)',
      startTime: '20:00',
      endTime: '05:00',
      gracePeriod: 15,
      lunchDuration: 60,
    },
  });

  // 9. Create Leave Types
  console.log('🏖️ Creating Leave Types...');
  const casualLeave = await prisma.leaveType.create({
    data: {
      organizationId: org.id,
      name: 'Casual Leave (CL)',
      code: 'CL',
      description: 'Urgent personal and family matters',
      isPaid: true,
      requiresProof: false,
      annualAllocation: 12,
      carryForward: false,
    },
  });

  const sickLeave = await prisma.leaveType.create({
    data: {
      organizationId: org.id,
      name: 'Medical / Sick Leave (SL)',
      code: 'SL',
      description: 'Illness and medical recovery (proof required for > 2 days)',
      isPaid: true,
      requiresProof: true,
      annualAllocation: 7,
      carryForward: false,
    },
  });

  const earnedLeave = await prisma.leaveType.create({
    data: {
      organizationId: org.id,
      name: 'Earned / Privilege Leave (EL)',
      code: 'EL',
      description: 'Annual statutory earned leave under Factories / BOCW Act',
      isPaid: true,
      requiresProof: false,
      annualAllocation: 15,
      carryForward: true,
      maxCarryForward: 30,
    },
  });

  const lossOfPay = await prisma.leaveType.create({
    data: {
      organizationId: org.id,
      name: 'Loss of Pay (LOP)',
      code: 'LOP',
      description: 'Unpaid leave after paid quota exhaustion or unapproved absence',
      isPaid: false,
      requiresProof: false,
      annualAllocation: 0,
      carryForward: false,
    },
  });

  // 10. Create Employees (Direct & Contractor Staff)
  console.log('👷 Creating Employees & Worker records...');
  const employeeData = [
    // 1. Direct Worker (Linked to workerUser)
    {
      code: 'EMP-DIR-001',
      userId: workerUser.id,
      firstName: 'Ramesh',
      lastName: 'Kumar',
      phone: '+91 98111 22331',
      status: 'ACTIVE',
      employmentType: 'DIRECT',
      dailyRate: 850,
      tradeId: trades['Bar Bender / Steel Fixer'].id,
      contractorId: null,
      uanNumber: '101234567890',
      esiNumber: '31000123450000001',
      panNumber: 'ABCDE1234F',
      aadharNumber: '5421 8765 4321',
      dateOfJoining: new Date('2025-02-01'),
      projectId: project1.id,
    },
    {
      code: 'EMP-DIR-002',
      userId: null,
      firstName: 'Sunil',
      lastName: 'Verma',
      phone: '+91 98111 22332',
      status: 'ACTIVE',
      employmentType: 'DIRECT',
      dailyRate: 900,
      tradeId: trades['Electrician'].id,
      contractorId: null,
      uanNumber: '101234567891',
      esiNumber: '31000123450000002',
      panNumber: 'BCDEF2345G',
      aadharNumber: '5421 8765 4322',
      dateOfJoining: new Date('2025-02-10'),
      projectId: project1.id,
    },
    {
      code: 'EMP-DIR-003',
      userId: null,
      firstName: 'Mohammad',
      lastName: 'Irfan',
      phone: '+91 98111 22333',
      status: 'ACTIVE',
      employmentType: 'DIRECT',
      dailyRate: 800,
      tradeId: trades['Mason / Bricklayer'].id,
      contractorId: null,
      uanNumber: '101234567892',
      esiNumber: '31000123450000003',
      panNumber: 'CDEFG3456H',
      aadharNumber: '5421 8765 4323',
      dateOfJoining: new Date('2025-03-01'),
      projectId: project1.id,
    },
    {
      code: 'EMP-DIR-004',
      userId: null,
      firstName: 'Deepak',
      lastName: 'Pawar',
      phone: '+91 98111 22334',
      status: 'ACTIVE',
      employmentType: 'DIRECT',
      dailyRate: 950,
      tradeId: trades['Welder / Fabricator'].id,
      contractorId: null,
      uanNumber: '101234567893',
      esiNumber: '31000123450000004',
      panNumber: 'DEFGH4567I',
      aadharNumber: '5421 8765 4324',
      dateOfJoining: new Date('2025-03-15'),
      projectId: project2.id,
    },
    // Contractor 1 Workers (Sai Labour Services)
    {
      code: 'EMP-CON-005',
      userId: null,
      firstName: 'Manoj',
      lastName: 'Patil',
      phone: '+91 97222 33441',
      status: 'ACTIVE',
      employmentType: 'CONTRACTOR',
      dailyRate: 580,
      tradeId: trades['General Construction Helper'].id,
      contractorId: contractor1.id,
      uanNumber: '101234567896',
      esiNumber: '31000123450000007',
      aadharNumber: '6532 9876 5431',
      dateOfJoining: new Date('2025-06-01'),
      projectId: project1.id,
    },
    {
      code: 'EMP-CON-006',
      userId: null,
      firstName: 'Santosh',
      lastName: 'Shinde',
      phone: '+91 97222 33442',
      status: 'ACTIVE',
      employmentType: 'CONTRACTOR',
      dailyRate: 740,
      tradeId: trades['Bar Bender / Steel Fixer'].id,
      contractorId: contractor1.id,
      uanNumber: '101234567897',
      esiNumber: '31000123450000008',
      aadharNumber: '6532 9876 5432',
      dateOfJoining: new Date('2025-06-10'),
      projectId: project1.id,
    },
    {
      code: 'EMP-CON-007',
      userId: null,
      firstName: 'Pradeep',
      lastName: 'Gaikwad',
      phone: '+91 97222 33443',
      status: 'ACTIVE',
      employmentType: 'CONTRACTOR',
      dailyRate: 720,
      tradeId: trades['Mason / Bricklayer'].id,
      contractorId: contractor1.id,
      uanNumber: '101234567898',
      esiNumber: '31000123450000009',
      aadharNumber: '6532 9876 5433',
      dateOfJoining: new Date('2025-07-01'),
      projectId: project2.id,
    },
    // Contractor 2 Worker (Metro Formwork)
    {
      code: 'EMP-CON-008',
      userId: null,
      firstName: 'Suresh',
      lastName: 'Rathod',
      phone: '+91 97333 44551',
      status: 'ACTIVE',
      employmentType: 'CONTRACTOR',
      dailyRate: 800,
      tradeId: trades['Carpenter / Formwork'].id,
      contractorId: contractor2.id,
      uanNumber: '101234567899',
      esiNumber: '31000123450000010',
      aadharNumber: '7643 0987 6541',
      dateOfJoining: new Date('2025-08-01'),
      projectId: project1.id,
    },
  ];

  const employees: any[] = [];
  for (const emp of employeeData) {
    const created = await prisma.employee.create({
      data: {
        organizationId: org.id,
        userId: emp.userId,
        code: emp.code,
        firstName: emp.firstName,
        lastName: emp.lastName,
        phone: emp.phone,
        status: emp.status,
        employmentType: emp.employmentType,
        dailyRate: emp.dailyRate,
        tradeId: emp.tradeId,
        contractorId: emp.contractorId,
        uanNumber: emp.uanNumber,
        esiNumber: emp.esiNumber,
        panNumber: (emp as any).panNumber,
        aadharNumber: emp.aadharNumber,
        dateOfJoining: emp.dateOfJoining,
      },
    });
    (created as any).targetProjectId = emp.projectId;
    employees.push(created);

    // Project assignment
    await prisma.projectEmployee.create({
      data: {
        projectId: emp.projectId,
        employeeId: created.id,
      },
    });

    // Seed Leave Balances
    await prisma.leaveBalance.create({
      data: {
        organizationId: org.id,
        employeeId: created.id,
        leaveTypeId: casualLeave.id,
        year: 2026,
        allocated: 12,
        used: 2,
        pending: 1,
      },
    });
  }
  console.log(`✓ ${employees.length} Employees & Contractor Workers created`);

  // 11. Create Work Assignments (The Core Domain Chain)
  // Worker -> WorkAssignment -> Project -> Site -> Zone -> Supervisor -> Shift
  console.log('🔗 Establishing Work Assignments & Domain Chain...');
  // Assign Worker 0 (Rajesh Kumar), Worker 1 (Sunil Verma), Worker 2 (Mohammad Irfan),
  // and Contractor Workers 4 (Manoj Patil) & 5 (Santosh Shinde) to Supervisor Vikas Jadhav on Site A
  const crewEmployees = [employees[0], employees[1], employees[2], employees[4], employees[5]];

  for (const worker of crewEmployees) {
    await prisma.workAssignment.create({
      data: {
        organizationId: org.id,
        employeeId: worker.id,
        projectId: project1.id,
        siteId: siteA.id,
        zoneId: zone1.id,
        tradeId: worker.tradeId,
        shiftTemplateId: dayShift.id,
        supervisorId: supervisorUser.id, // Explicitly supervised by Vikas Jadhav
        title: `${worker.firstName}'s Construction Shift Assignment`,
        description: 'Underground Station Box 1 structural work',
        status: 'IN_PROGRESS',
        effectiveFrom: new Date('2026-01-01'),
      },
    });
  }
  console.log(`✓ Crew of ${crewEmployees.length} workers assigned to Supervisor ${supervisorUser.firstName} ${supervisorUser.lastName}`);

  // 12. Create Rosters & Daily Attendance Records
  console.log('📅 Creating Rosters, Attendance Punches, and Exceptions...');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    const shift = dayShift;

    const roster = await prisma.roster.create({
      data: {
        organizationId: org.id,
        employeeId: emp.id,
        shiftTemplateId: shift.id,
        date: today,
        status: 'SCHEDULED',
      },
    });

    const isLate = i === 1 || i === 5; // Sunil Verma & Santosh Shinde late
    const inTime = new Date(today);
    inTime.setHours(isLate ? 8 : 7, isLate ? 35 : 55, 0, 0);

    const outTime = new Date(today);
    outTime.setHours(17, 15, 0, 0);

    const assignedSite = emp.targetProjectId === project1.id ? siteA : siteB;

    // Time punch IN
    await prisma.timePunch.create({
      data: {
        organizationId: org.id,
        employeeId: emp.id,
        siteId: assignedSite.id,
        punchType: 'IN',
        punchTime: inTime,
        latitude: assignedSite.latitude! + 0.0001,
        longitude: assignedSite.longitude! + 0.0001,
        deviceInfo: 'Gate Tablet #01 - Face & GPS Verified',
        isVerified: true,
      },
    });

    // Time punch OUT
    await prisma.timePunch.create({
      data: {
        organizationId: org.id,
        employeeId: emp.id,
        siteId: assignedSite.id,
        punchType: 'OUT',
        punchTime: outTime,
        latitude: assignedSite.latitude! + 0.0001,
        longitude: assignedSite.longitude! + 0.0001,
        deviceInfo: 'Gate Tablet #01 - Face & GPS Verified',
        isVerified: true,
      },
    });

    const totalMinutes = Math.round((outTime.getTime() - inTime.getTime()) / (1000 * 60)) - 60;
    const status = isLate ? 'LATE' : 'PRESENT';

    const dailyRecord = await prisma.dailyAttendance.create({
      data: {
        organizationId: org.id,
        employeeId: emp.id,
        date: today,
        rosterId: roster.id,
        firstPunchIn: inTime,
        lastPunchOut: outTime,
        totalMinutes: Math.max(0, totalMinutes),
        breakMinutes: 60,
        status,
      },
    });

    if (isLate) {
      await prisma.attendanceException.create({
        data: {
          organizationId: org.id,
          dailyAttendanceId: dailyRecord.id,
          type: 'LATE_IN',
          minutes: 35,
          status: 'PENDING',
          notes: 'Traffic congestion on Western Express Highway',
        },
      });
    }
  }
  console.log(`✓ Daily attendance and punches generated for ${employees.length} workers`);

  // 13. Create Approval Workflow Chains & Requests
  console.log('⚡ Setting up Approval Workflow Chains & Dynamic Requests...');
  const leaveChain = await prisma.approvalChain.create({
    data: {
      organizationId: org.id,
      name: 'Standard Leave Approval',
      entityType: 'LEAVE_REQUEST',
      steps: {
        create: [
          { stepOrder: 1, approverRole: 'SUPERVISOR', isRequired: true },
          { stepOrder: 2, approverRole: 'HR_ADMIN', isRequired: true },
        ],
      },
    },
    include: { steps: true },
  });

  const otChain = await prisma.approvalChain.create({
    data: {
      organizationId: org.id,
      name: 'Overtime Permission Chain',
      entityType: 'OVERTIME_REQUEST',
      steps: {
        create: [
          { stepOrder: 1, approverRole: 'SUPERVISOR', isRequired: true },
          { stepOrder: 2, approverRole: 'PROJECT_MANAGER', isRequired: false },
        ],
      },
    },
    include: { steps: true },
  });

  // Create a pending Leave Request for worker Rajesh Kumar
  const leaveReq = await prisma.leaveRequest.create({
    data: {
      organizationId: org.id,
      employeeId: employees[0].id,
      leaveTypeId: casualLeave.id,
      startDate: new Date(today.getTime() + 86400000 * 2),
      endDate: new Date(today.getTime() + 86400000 * 3),
      reason: 'Personal family ceremony at home village',
      status: 'PENDING',
    },
  });

  // Approval request dynamically targeted to Supervisor Vikas Jadhav
  await prisma.approvalRequest.create({
    data: {
      organizationId: org.id,
      chainId: leaveChain.id,
      entityType: 'LEAVE_REQUEST',
      entityId: leaveReq.id,
      requesterId: workerUser.id,
      targetEmployeeId: employees[0].id,
      assignedApproverId: supervisorUser.id, // Dynamically resolved supervisor!
      currentStep: 1,
      status: 'PENDING',
    },
  });
  console.log(`✓ Approval chains and pending requests routed to Supervisor ${supervisorUser.firstName}`);

  // 14. Create Workforce Requirements (for Project Manager)
  console.log('📊 Creating Manpower Planning Requirements...');
  const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const nextMonthEnd = new Date(today.getFullYear(), today.getMonth() + 2, 0);

  await prisma.workforceRequirement.create({
    data: {
      organizationId: org.id,
      projectId: project1.id,
      tradeId: trades['Bar Bender / Steel Fixer'].id,
      requiredCount: 5,
      startDate: nextMonthStart,
      endDate: nextMonthEnd,
    },
  });

  await prisma.workforceRequirement.create({
    data: {
      organizationId: org.id,
      projectId: project1.id,
      tradeId: trades['Carpenter / Formwork'].id,
      requiredCount: 3,
      startDate: nextMonthStart,
      endDate: nextMonthEnd,
    },
  });

  // 15. Create Sample Payroll Run & Payslips (for HR Admin)
  console.log('💰 Creating Payroll Run & Payslips (Indian Statutory Formulas)...');
  const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

  const payrollRun = await prisma.payrollRun.create({
    data: {
      organizationId: org.id,
      periodStart: prevMonthStart,
      periodEnd: prevMonthEnd,
      processedBy: hrAdminUser.id,
      status: 'COMPLETED',
    },
  });

  for (let i = 0; i < 4; i++) {
    const emp = employees[i];
    const workedDays = 26;
    const basePay = workedDays * emp.dailyRate;
    const epfEmployee = Math.round(basePay * 0.12);
    const epfEmployer = Math.round(basePay * 0.12);
    const esiEmployee = Math.round(basePay * 0.0075);
    const esiEmployer = Math.round(basePay * 0.0325);
    const profTax = 200;
    const grossPay = basePay;
    const netPay = grossPay - (epfEmployee + esiEmployee + profTax);

    await prisma.payslip.create({
      data: {
        organizationId: org.id,
        payrollRunId: payrollRun.id,
        employeeId: emp.id,
        basePay,
        overtimePay: 0,
        leaveDeductions: 0,
        advances: 0,
        otherDeductions: 0,
        epfEmployee,
        epfEmployer,
        esiEmployee,
        esiEmployer,
        professionalTax: profTax,
        tds: 0,
        grossPay,
        netPay,
        status: 'PAID',
      },
    });
  }
  console.log(`✓ Completed Payroll Run with 4 Payslips generated`);

  // 15b. Create Compliance Documents and Training Records
  console.log('📜 Creating Compliance Documents & Training Records...');
  const expirySoon = new Date();
  expirySoon.setDate(expirySoon.getDate() + 15); // Expiring in 15 days

  await prisma.document.create({
    data: {
      employeeId: employees[0].id,
      type: 'CERTIFICATION',
      fileUrl: 'https://docs.construction.com/certs/rebar-safety-001.pdf',
      status: 'VERIFIED',
      expiryDate: expirySoon,
    },
  });

  await prisma.document.create({
    data: {
      employeeId: employees[1].id,
      type: 'ID',
      fileUrl: 'https://docs.construction.com/id/electrician-license-002.pdf',
      status: 'VERIFIED',
      expiryDate: expirySoon,
    },
  });

  await prisma.trainingRecord.create({
    data: {
      organizationId: org.id,
      employeeId: employees[0].id,
      name: 'Deep Excavation Safety Protocol (OSHA/BOCW)',
      provider: 'National Safety Council India',
      completionDate: new Date('2025-03-01'),
      expiryDate: expirySoon,
      status: 'ACTIVE',
    },
  });

  // 16. Create Notifications
  console.log('🔔 Creating System Notifications...');
  await prisma.notification.create({
    data: {
      organizationId: org.id,
      title: '📋 Daily Muster Verified for Station Box 1',
      body: 'Site Manager Rajesh Bansal verified the morning turnout of 5 crew workers.',
      type: 'INFO',
      read: false,
    },
  });

  await prisma.notification.create({
    data: {
      organizationId: org.id,
      title: '⚠️ 2 Late Arrival Exceptions Detected',
      body: 'Western Express Highway delay reported for Sunil Verma and Santosh Shinde.',
      type: 'ALERT',
      read: false,
    },
  });

  // 17. Seed Versioned Statutory Rules (India Labour Codes 2025)
  console.log('⚖️ Creating Versioned Statutory Rules (2025 Labour Codes)...');
  await prisma.statutoryRule.createMany({
    data: [
      {
        organizationId: org.id,
        code: 'EPF_CENTRAL_2025',
        name: 'Employees Provident Fund (Code on Social Security, 2020)',
        laborCode: 'SOCIAL_SECURITY',
        jurisdiction: 'CENTRAL',
        minHeadcount: 20,
        wageCeiling: 15000,
        employeeRate: 12.0,
        employerRate: 12.0,
        fiftyPercentWageRuleEnabled: true,
        statutorySource: 'Ministry of Labour & Employment Gazette Notification S.O. 5012(E)',
        version: 1,
        isActive: true,
        parameters: JSON.stringify({ adminChargesRate: 0.5, edliRate: 0.5, epsRate: 8.33, epfEmployerBalance: 3.67 }),
      },
      {
        organizationId: org.id,
        code: 'ESIC_CENTRAL_2025',
        name: 'Employees State Insurance (Code on Social Security, 2020)',
        laborCode: 'SOCIAL_SECURITY',
        jurisdiction: 'CENTRAL',
        minHeadcount: 10,
        wageCeiling: 21000,
        employeeRate: 0.75,
        employerRate: 3.25,
        fiftyPercentWageRuleEnabled: true,
        statutorySource: 'ESIC Central Notification F. No. N-12/13/1/2019-P&D',
        version: 1,
        isActive: true,
        parameters: JSON.stringify({ medicalBenefitEnabled: true, disabilityCoverEnabled: true }),
      },
      {
        organizationId: org.id,
        code: 'OT_CODE_ON_WAGES_2025',
        name: 'Statutory Overtime Calculation (Code on Wages, 2019)',
        laborCode: 'WAGES',
        jurisdiction: 'CENTRAL',
        minHeadcount: 1,
        overtimeMultiplier: 2.0,
        fiftyPercentWageRuleEnabled: true,
        statutorySource: 'Section 14, Code on Wages, 2019 (Minimum 2x Normal Wage)',
        version: 1,
        isActive: true,
        parameters: JSON.stringify({ dailyHourThreshold: 8, weeklyHourThreshold: 48, restIntervalMandatory: true }),
      },
      {
        organizationId: org.id,
        code: 'BOCW_WELFARE_CESS_2025',
        name: 'Building & Construction Workers Welfare Cess (OSH&WC Code, 2020)',
        laborCode: 'OSH_WC',
        jurisdiction: 'CENTRAL',
        minHeadcount: 10,
        employeeRate: 0.0,
        employerRate: 1.0,
        statutorySource: 'Building and Other Construction Workers Welfare Cess Rules',
        version: 1,
        isActive: true,
        parameters: JSON.stringify({ cessOnCostOfConstructionPercentage: 1.0 }),
      },
    ],
  });

  // 18. Create Official Workplace Locations & Geofences
  console.log('🌐 Creating Workplace Locations & Geofences...');
  const location1 = await prisma.location.create({
    data: {
      organizationId: org.id,
      projectId: project1.id,
      siteId: project1.sites[0].id,
      code: 'LOC-METRO-01',
      name: 'Metro Station Box Pier 10-18 Gate Kiosk',
      address: 'Western Express Highway, Andheri East, Mumbai',
      latitude: 19.1136,
      longitude: 72.8697,
      radiusMeters: 300,
      status: 'ACTIVE',
    },
  });

  const location2 = await prisma.location.create({
    data: {
      organizationId: org.id,
      projectId: project2.id,
      siteId: project2.sites[0].id,
      code: 'LOC-TOWER-01',
      name: 'Grand Apex Commercial Tower Main Gate',
      address: 'Bandra-Kurla Complex, Mumbai',
      latitude: 19.0657,
      longitude: 72.8683,
      radiusMeters: 150,
      status: 'ACTIVE',
    },
  });

  // 19. Create Formal Construction Work Assignments
  console.log('📋 Creating Construction Work Assignments...');
  await prisma.workAssignment.createMany({
    data: [
      {
        organizationId: org.id,
        employeeId: employees[0].id, // Ramesh Kumar (Mason)
        projectId: project1.id,
        siteId: siteA.id,
        zoneId: zone1.id,
        tradeId: employees[0].tradeId,
        shiftTemplateId: dayShift.id,
        supervisorId: supervisorUser.id,
        title: 'Main Concourse Block Masonry & Brickwork',
        description: 'Deploy on Pier 12 foundation concourse block masonry work.',
        status: 'ACTIVE',
        effectiveFrom: new Date('2026-01-15T00:00:00Z'),
      },
      {
        organizationId: org.id,
        employeeId: employees[1].id, // Suresh BarBender (Bar Bender)
        projectId: project1.id,
        siteId: siteA.id,
        zoneId: zone1.id,
        tradeId: employees[1].tradeId,
        shiftTemplateId: dayShift.id,
        supervisorId: supervisorUser.id,
        title: 'Platform Beam Rebar Reinforcement',
        description: 'Steel reinforcement tying for Concourse Level 1.',
        status: 'ACTIVE',
        effectiveFrom: new Date('2026-01-15T00:00:00Z'),
      },
      {
        organizationId: org.id,
        employeeId: employees[2].id, // Mahesh Carpenter
        projectId: project1.id,
        siteId: siteA.id,
        zoneId: siteA.zones[1].id,
        tradeId: employees[2].tradeId,
        shiftTemplateId: dayShift.id,
        supervisorId: supervisorUser.id,
        title: 'Track Bed Level 1 Shuttering Formwork',
        description: 'Plywood formwork and staging for Track Bed 1.',
        status: 'ACTIVE',
        effectiveFrom: new Date('2026-01-15T00:00:00Z'),
      },
    ],
  });

  // 20. Create Overtime Records
  console.log('⏱️ Creating Overtime Records...');
  await prisma.overtimeRecord.create({
    data: {
      organizationId: org.id,
      employeeId: employees[0].id,
      projectId: project1.id,
      siteId: siteA.id,
      date: new Date('2026-03-10T00:00:00Z'),
      hoursRequested: 2.5,
      hoursApproved: 2.5,
      calculatedRateMultiplier: 2.0,
      hourlyWageRate: 100.0,
      totalOvertimePay: 500.0,
      status: 'PENDING_HR',
      reason: 'Continuous concrete pour on Station Box Concourse Slab',
      supervisorNote: 'Verified by Supervisor Vikas Jadhav. Gang worked until 20:30.',
      supervisorId: supervisorUser.id,
    },
  });

  console.log('\n======================================================');
  console.log('🎉 9-ROLE SEEDING COMPLETED SUCCESSFULLY!');
  console.log('======================================================');
  console.log('Standard Password for all accounts: password123\n');
  console.log('1. Platform Admin: platform.admin@construction.com');
  console.log('2. Org Owner:     owner@construction.com');
  console.log('3. HR Admin:      hr.admin@construction.com');
  console.log('4. HR Manager:    hr.manager@construction.com');
  console.log('5. Project Mgr:   pm@construction.com');
  console.log('6. Site Manager:  site.manager@construction.com');
  console.log('7. Supervisor:    supervisor@construction.com');
  console.log('8. Contractor:    contractor@construction.com');
  console.log('9. Worker:        worker@construction.com');
  console.log('======================================================\n');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
