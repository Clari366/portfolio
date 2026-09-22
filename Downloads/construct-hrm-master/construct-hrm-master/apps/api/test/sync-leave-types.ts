import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  const orgs = await prisma.organization.findMany();
  for (const org of orgs) {
    console.log('Ensuring leave types for:', org.name);

    // 1. Casual Leave
    const cl = await prisma.leaveType.findFirst({
      where: { organizationId: org.id, name: { contains: 'Casual' } },
    });
    if (cl) {
      await prisma.leaveType.update({
        where: { id: cl.id },
        data: {
          code: 'CL',
          description: 'Urgent personal and family matters',
          annualAllocation: 12,
          isPaid: true,
        },
      });
    }

    // 2. Sick Leave
    const sl = await prisma.leaveType.findFirst({
      where: { organizationId: org.id, name: { contains: 'Sick' } },
    });
    if (sl) {
      await prisma.leaveType.update({
        where: { id: sl.id },
        data: {
          code: 'SL',
          description: 'Illness and medical recovery (proof required for > 2 days)',
          annualAllocation: 7,
          isPaid: true,
          requiresProof: true,
        },
      });
    }

    // 3. Earned Leave
    const el = await prisma.leaveType.findFirst({
      where: { organizationId: org.id, name: { contains: 'Earned' } },
    });
    if (!el) {
      await prisma.leaveType.create({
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
    } else {
      await prisma.leaveType.update({
        where: { id: el.id },
        data: { code: 'EL', isPaid: true, annualAllocation: 15, carryForward: true, maxCarryForward: 30 },
      });
    }

    // 4. Loss of Pay
    const lop = await prisma.leaveType.findFirst({
      where: { organizationId: org.id, name: { contains: 'Loss of Pay' } },
    });
    if (!lop) {
      await prisma.leaveType.create({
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
    } else {
      await prisma.leaveType.update({
        where: { id: lop.id },
        data: { code: 'LOP', isPaid: false, annualAllocation: 0 },
      });
    }
  }

  console.log('✅ Leave types successfully synced across all organizations!');
}

run()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
