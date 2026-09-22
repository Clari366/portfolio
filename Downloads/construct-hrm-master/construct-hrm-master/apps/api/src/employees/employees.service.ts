import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { sanitizeEmployeeKYC } from '../common/utils/security.util.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string, user?: any, userRole?: string) {
    let whereClause: any = { organizationId };

    if (userRole === 'SUPERVISOR' && user?.id) {
      // Filter to workers with active assignment under this supervisor
      const assignments = await this.prisma.workAssignment.findMany({
        where: { organizationId, supervisorId: user.id, status: { in: ['ACTIVE', 'IN_PROGRESS'] } },
        select: { employeeId: true },
      });
      const crewIds = assignments.map((a) => a.employeeId);
      whereClause.id = { in: crewIds };
    } else if (userRole === 'CONTRACTOR' && user?.contractorId) {
      whereClause.contractorId = user.contractorId;
    } else if (userRole === 'EMPLOYEE' && user?.id) {
      whereClause.userId = user.id;
    } else if (userRole === 'PROJECT_MANAGER' && user?.id) {
      const projects = await this.prisma.project.findMany({
        where: { organizationId, managerId: user.id },
        select: { id: true },
      });
      const projectIds = projects.map((p) => p.id);
      const projectEmployees = await this.prisma.projectEmployee.findMany({
        where: { projectId: { in: projectIds } },
        select: { employeeId: true },
      });
      whereClause.id = { in: projectEmployees.map((pe) => pe.employeeId) };
    } else if (userRole === 'SITE_MANAGER' && user?.id) {
      const sites = await this.prisma.site.findMany({
        where: { organizationId, managerId: user.id },
        select: { id: true },
      });
      const siteIds = sites.map((s) => s.id);
      const assignments = await this.prisma.workAssignment.findMany({
        where: { organizationId, siteId: { in: siteIds } },
        select: { employeeId: true },
      });
      whereClause.id = { in: assignments.map((a) => a.employeeId) };
    }

    const employees = await this.prisma.employee.findMany({
      where: whereClause,
      include: {
        trade: true,
        contractor: true,
      },
    });

    const isFullAccessRole = ['OWNER', 'HR_ADMIN'].includes(userRole || '');
    return employees.map((emp) => sanitizeEmployeeKYC(emp, isFullAccessRole));
  }

  async findOne(organizationId: string, employeeId: string, userRole?: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
      include: {
        trade: true,
        contractor: true,
        skills: {
          include: { skill: true }
        },
        documents: true,
        onboarding: {
          include: {
            tasks: true
          }
        }
      }
    });

    if (!employee) {
      throw new NotFoundException(`Employee not found`);
    }

    const isFullAccessRole = ['OWNER', 'HR_ADMIN'].includes(userRole || '');
    return sanitizeEmployeeKYC(employee, isFullAccessRole);
  }

  async create(organizationId: string, data: any) {
    const shouldCreateUser = Boolean(data.createLoginUser || data.createPortalUser);
    const userEmail = (data.email || data.portalEmail)?.trim();
    const userPassword = data.password || data.portalPassword || 'password123';
    const userRole = data.role || data.portalRole || 'EMPLOYEE';

    const {
      projectId,
      siteId,
      zoneId,
      shiftTemplateId,
      supervisorId,
      tradeId,
      contractorId,
      salaryStructureId,
      dailyRate,
      uanNumber,
      panNumber,
      bankAccountNumber,
      bankIfscCode,
      code,
      firstName,
      lastName,
      phone,
      status = 'ACTIVE',
      employmentType = 'DIRECT',
      dateOfJoining,
      dateOfBirth,
      branchId,
      departmentId,
    } = data;

    const esiNumber = data.esicNumber || data.esiNumber || null;
    const aadharNumber = data.aadhaarNumber || data.aadharNumber || null;

    if (!firstName || !lastName) {
      throw new BadRequestException('First name and last name are required.');
    }

    return this.prisma.$transaction(async (tx) => {
      let userId: string | null = null;

      if (shouldCreateUser && userEmail) {
        let existingUser = await tx.user.findUnique({ where: { email: userEmail } });
        if (!existingUser) {
          const passwordHash = await bcrypt.hash(userPassword, 10);
          existingUser = await tx.user.create({
            data: {
              email: userEmail,
              passwordHash,
              firstName,
              lastName,
              isActive: true,
            },
          });
        }

        const existingMember = await tx.organizationMember.findFirst({
          where: { organizationId, userId: existingUser.id },
        });

        if (!existingMember) {
          await tx.organizationMember.create({
            data: {
              organizationId,
              userId: existingUser.id,
              role: userRole,
            },
          });
        }
        userId = existingUser.id;
      }

      const empCode = code || `EMP-${Date.now().toString().slice(-4)}`;

      const employee = await tx.employee.create({
        data: {
          organizationId,
          code: empCode,
          firstName,
          lastName,
          phone: phone || null,
          status: status || 'ACTIVE',
          employmentType: employmentType || 'DIRECT',
          dailyRate: typeof dailyRate === 'string' ? parseFloat(dailyRate) : (dailyRate ?? 650),
          tradeId: tradeId || null,
          contractorId: contractorId || null,
          salaryStructureId: salaryStructureId || null,
          branchId: branchId || null,
          departmentId: departmentId || null,
          userId,
          uanNumber: uanNumber || null,
          esiNumber: esiNumber || null,
          panNumber: panNumber || null,
          aadharNumber: aadharNumber || null,
          bankAccountNumber: bankAccountNumber || null,
          bankIfscCode: bankIfscCode || null,
          dateOfJoining: dateOfJoining ? new Date(dateOfJoining) : new Date(),
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        },
        include: {
          trade: true,
          contractor: true,
          salaryStructure: true,
          user: true,
        },
      });

      if (projectId && siteId) {
        await tx.workAssignment.create({
          data: {
            organizationId,
            employeeId: employee.id,
            projectId,
            siteId,
            zoneId: zoneId || null,
            tradeId: tradeId || null,
            contractorId: contractorId || null,
            shiftTemplateId: shiftTemplateId || null,
            supervisorId: supervisorId || null,
            title: `Initial Site Placement - ${siteId}`,
            status: 'ACTIVE',
            effectiveFrom: new Date(),
          },
        });
      }

      return employee;
    });
  }

  async update(organizationId: string, employeeId: string, data: any) {
    await this.findOne(organizationId, employeeId);
    
    const updatePayload: any = {};
    if (data.firstName !== undefined) updatePayload.firstName = data.firstName;
    if (data.lastName !== undefined) updatePayload.lastName = data.lastName;
    if (data.phone !== undefined) updatePayload.phone = data.phone;
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.employmentType !== undefined) updatePayload.employmentType = data.employmentType;
    if (data.dailyRate !== undefined) updatePayload.dailyRate = typeof data.dailyRate === 'string' ? parseFloat(data.dailyRate) : data.dailyRate;
    if (data.tradeId !== undefined) updatePayload.tradeId = data.tradeId || null;
    if (data.contractorId !== undefined) updatePayload.contractorId = data.contractorId || null;
    if (data.salaryStructureId !== undefined) updatePayload.salaryStructureId = data.salaryStructureId || null;
    if (data.uanNumber !== undefined) updatePayload.uanNumber = data.uanNumber || null;
    if (data.esiNumber !== undefined) updatePayload.esiNumber = data.esiNumber || null;
    if (data.panNumber !== undefined) updatePayload.panNumber = data.panNumber || null;
    if (data.aadharNumber !== undefined) updatePayload.aadharNumber = data.aadharNumber || null;
    if (data.bankAccountNumber !== undefined) updatePayload.bankAccountNumber = data.bankAccountNumber || null;
    if (data.bankIfscCode !== undefined) updatePayload.bankIfscCode = data.bankIfscCode || null;
    if (data.dateOfJoining !== undefined) updatePayload.dateOfJoining = data.dateOfJoining ? new Date(data.dateOfJoining) : null;
    if (data.dateOfBirth !== undefined) updatePayload.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;

    return this.prisma.employee.update({
      where: { id: employeeId },
      data: updatePayload,
      include: {
        trade: true,
        contractor: true,
        salaryStructure: true,
      }
    });
  }

  async remove(organizationId: string, employeeId: string) {
    await this.findOne(organizationId, employeeId);
    return this.prisma.employee.delete({
      where: { id: employeeId }
    });
  }
}
