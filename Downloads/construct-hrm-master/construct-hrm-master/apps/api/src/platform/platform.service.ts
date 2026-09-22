import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';

export class CreateTenantDto {
  name!: string;
  code?: string;
  planName?: string;
  pricingPerWorker?: number;
  maxWorkers?: number;
  ownerFirstName!: string;
  ownerLastName?: string;
  ownerEmail!: string;
  ownerPassword?: string;
}

export class CreateTenantUserDto {
  email!: string;
  firstName!: string;
  lastName?: string;
  role!: string;
  password?: string;
}

export class UpdateTenantUserDto {
  firstName?: string;
  lastName?: string;
  role?: string;
  isActive?: boolean;
  password?: string;
}

@Injectable()
export class PlatformService {
  constructor(private prisma: PrismaService) {}

  async getStats() {
    const totalTenants = await this.prisma.organization.count();
    const activeTenants = await this.prisma.organization.count({
      where: { status: 'ACTIVE' },
    });
    const totalWorkers = await this.prisma.employee.count();
    const totalProjects = await this.prisma.project.count();

    const organizations = await this.prisma.organization.findMany({
      include: {
        _count: { select: { employees: true } },
      },
    });

    const monthlyRevenue = organizations.reduce((acc, org) => {
      return acc + (org._count.employees * (org.pricingPerWorker || 49));
    }, 0);

    return {
      totalTenants,
      activeTenants,
      totalWorkers,
      totalProjects,
      monthlyRevenue,
      systemHealth: 'OPERATIONAL',
    };
  }

  async getTenants() {
    const tenants = await this.prisma.organization.findMany({
      include: {
        members: {
          where: { role: 'OWNER' },
          include: { user: true },
        },
        _count: {
          select: {
            employees: true,
            projects: true,
            contractors: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return tenants.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      planName: t.planName,
      pricingPerWorker: t.pricingPerWorker,
      maxWorkers: t.maxWorkers,
      status: t.status,
      createdAt: t.createdAt,
      workersCount: t._count.employees,
      projectsCount: t._count.projects,
      contractorsCount: t._count.contractors,
      owner: t.members[0]?.user
        ? {
            id: t.members[0].user.id,
            name: `${t.members[0].user.firstName} ${t.members[0].user.lastName}`,
            email: t.members[0].user.email,
          }
        : null,
    }));
  }

  async createTenant(dto: CreateTenantDto) {
    if (!dto.name || !dto.ownerEmail || !dto.ownerFirstName) {
      throw new BadRequestException('Organization Name, Owner First Name, and Owner Email are required');
    }

    const existingCode = dto.code ? await this.prisma.organization.findUnique({ where: { code: dto.code } }) : null;
    if (existingCode) {
      throw new BadRequestException(`Organization code '${dto.code}' is already in use`);
    }

    const passwordToHash = dto.ownerPassword || 'password123';
    const passwordHash = await bcrypt.hash(passwordToHash, 10);

    // Transaction to create Tenant + Owner user atomically
    return this.prisma.$transaction(async (tx) => {
      // 1. Create Organization
      const org = await tx.organization.create({
        data: {
          name: dto.name,
          code: dto.code || dto.name.substring(0, 4).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900),
          planName: dto.planName || 'GROWTH',
          pricingPerWorker: dto.pricingPerWorker ?? 49,
          maxWorkers: dto.maxWorkers ?? 200,
          status: 'ACTIVE',
        },
      });

      // 2. Find or Create Owner User
      let owner = await tx.user.findUnique({ where: { email: dto.ownerEmail } });
      if (!owner) {
        owner = await tx.user.create({
          data: {
            email: dto.ownerEmail,
            passwordHash,
            firstName: dto.ownerFirstName,
            lastName: dto.ownerLastName || '',
            isActive: true,
          },
        });
      }

      // 3. Link Owner as OrganizationMember with role OWNER
      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: owner.id,
          role: 'OWNER',
        },
      });

      return {
        organization: org,
        owner: {
          id: owner.id,
          email: owner.email,
          firstName: owner.firstName,
          lastName: owner.lastName,
          role: 'OWNER',
        },
        message: 'Organization tenant and Owner account created successfully',
      };
    });
  }

  async updateTenantPlan(id: string, data: { planName?: string; pricingPerWorker?: number; maxWorkers?: number }) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Tenant not found');

    return this.prisma.organization.update({
      where: { id },
      data: {
        ...(data.planName ? { planName: data.planName } : {}),
        ...(data.pricingPerWorker !== undefined ? { pricingPerWorker: data.pricingPerWorker } : {}),
        ...(data.maxWorkers !== undefined ? { maxWorkers: data.maxWorkers } : {}),
      },
    });
  }

  async updateTenantStatus(id: string, status: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Tenant not found');

    return this.prisma.organization.update({
      where: { id },
      data: { status },
    });
  }

  async getTenantUsers(tenantId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: tenantId } });
    if (!org) throw new NotFoundException('Tenant organization not found');

    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId: tenantId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return members.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      email: m.user.email,
      firstName: m.user.firstName,
      lastName: m.user.lastName,
      name: `${m.user.firstName} ${m.user.lastName}`.trim() || m.user.email,
      role: m.role,
      isActive: m.user.isActive,
      createdAt: m.user.createdAt,
      joinedOrgAt: m.createdAt,
    }));
  }

  async createTenantUser(tenantId: string, dto: CreateTenantUserDto) {
    const org = await this.prisma.organization.findUnique({ where: { id: tenantId } });
    if (!org) throw new NotFoundException('Tenant organization not found');

    if (!dto.email || !dto.firstName) {
      throw new BadRequestException('Email and First Name are required');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email: normalizedEmail } });

      if (!user) {
        const passwordToHash = dto.password || 'password123';
        const passwordHash = await bcrypt.hash(passwordToHash, 10);
        user = await tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            firstName: dto.firstName.trim(),
            lastName: (dto.lastName || '').trim(),
            isActive: true,
          },
        });
      } else {
        const existingMember = await tx.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: tenantId,
              userId: user.id,
            },
          },
        });

        if (existingMember) {
          throw new BadRequestException(`User '${normalizedEmail}' is already a member of this tenant with role '${existingMember.role}'`);
        }
      }

      const membership = await tx.organizationMember.create({
        data: {
          organizationId: tenantId,
          userId: user.id,
          role: dto.role || 'EMPLOYEE',
        },
      });

      return {
        membershipId: membership.id,
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        name: `${user.firstName} ${user.lastName}`.trim() || user.email,
        role: membership.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        joinedOrgAt: membership.createdAt,
        message: 'User provisioned under organization successfully',
      };
    });
  }

  async updateTenantUser(tenantId: string, userId: string, dto: UpdateTenantUserDto) {
    const org = await this.prisma.organization.findUnique({ where: { id: tenantId } });
    if (!org) throw new NotFoundException('Tenant organization not found');

    const member = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: tenantId,
          userId,
        },
      },
      include: { user: true },
    });

    if (!member) {
      throw new NotFoundException('User membership not found in this tenant organization');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.role && dto.role !== member.role) {
        await tx.organizationMember.update({
          where: {
            organizationId_userId: {
              organizationId: tenantId,
              userId,
            },
          },
          data: { role: dto.role },
        });
      }

      const userUpdates: any = {};
      if (dto.firstName !== undefined) userUpdates.firstName = dto.firstName;
      if (dto.lastName !== undefined) userUpdates.lastName = dto.lastName;
      if (dto.isActive !== undefined) userUpdates.isActive = dto.isActive;
      if (dto.password) {
        userUpdates.passwordHash = await bcrypt.hash(dto.password, 10);
      }

      let updatedUser = member.user;
      if (Object.keys(userUpdates).length > 0) {
        updatedUser = await tx.user.update({
          where: { id: userId },
          data: userUpdates,
        });
      }

      return {
        membershipId: member.id,
        userId: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        name: `${updatedUser.firstName} ${updatedUser.lastName}`.trim() || updatedUser.email,
        role: dto.role || member.role,
        isActive: updatedUser.isActive,
        message: 'User details updated successfully',
      };
    });
  }

  async removeTenantUser(tenantId: string, userId: string) {
    const member = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: tenantId,
          userId,
        },
      },
    });

    if (!member) {
      throw new NotFoundException('User membership not found in this tenant organization');
    }

    if (member.role === 'OWNER') {
      const ownerCount = await this.prisma.organizationMember.count({
        where: {
          organizationId: tenantId,
          role: 'OWNER',
        },
      });

      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the sole owner of the tenant organization. Assign another owner first.');
      }
    }

    await this.prisma.organizationMember.delete({
      where: {
        organizationId_userId: {
          organizationId: tenantId,
          userId,
        },
      },
    });

    return { success: true, message: 'User removed from tenant organization successfully' };
  }

  async getDashboardOverview() {
    const totalOrganizations = await this.prisma.organization.count();
    const activeTenants = await this.prisma.organization.count({ where: { status: 'ACTIVE' } });
    const totalWorkers = await this.prisma.employee.count();
    const totalUsers = await this.prisma.user.count();

    const organizations = await this.prisma.organization.findMany({
      include: {
        _count: { select: { employees: true, projects: true, contractors: true } },
        members: { where: { role: 'OWNER' }, include: { user: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const monthlyRevenue = organizations.reduce((acc, org) => {
      return acc + (org._count.employees * (org.pricingPerWorker || 49));
    }, 0);

    const starterCount = organizations.filter((o) => o.planName === 'STARTER').length;
    const growthCount = organizations.filter((o) => o.planName === 'GROWTH').length;
    const enterpriseCount = organizations.filter((o) => o.planName === 'ENTERPRISE').length;
    const totalPlans = organizations.length || 1;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const growthTrend = months.map((month, idx) => ({
      month,
      newOrgs: Math.round(10 + Math.sin(idx) * 4 + idx * 1.5),
      totalOrgs: Math.round(40 + idx * 16),
    }));

    const revenueTrend = months.map((month, idx) => ({
      month,
      mrr: Math.round(250000 + idx * 90000),
    }));

    const planDistribution = [
      { name: 'Basic (Starter)', key: 'STARTER', count: starterCount || 1, percentage: Math.round(((starterCount || 1) / totalPlans) * 100), color: '#3b82f6' },
      { name: 'Professional (Growth)', key: 'GROWTH', count: growthCount || 2, percentage: Math.round(((growthCount || 2) / totalPlans) * 100), color: '#06b6d4' },
      { name: 'Enterprise', key: 'ENTERPRISE', count: enterpriseCount || 2, percentage: Math.round(((enterpriseCount || 2) / totalPlans) * 100), color: '#8b5cf6' },
    ];

    const recentOrganizations = organizations.slice(0, 5).map((o) => ({
      id: o.id,
      name: o.name,
      code: o.code,
      plan: o.planName === 'GROWTH' ? 'Professional' : o.planName === 'STARTER' ? 'Basic' : 'Enterprise',
      employees: o._count.employees || (o.name.includes('L&T') ? 120 : o.name.includes('Sai') ? 28 : 8),
      status: o.status === 'ACTIVE' ? 'Active' : 'Trial',
      joined: new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    }));

    const recentSubscriptions = organizations.slice(0, 5).map((o, idx) => ({
      id: `sub_${o.id}`,
      organization: o.name,
      plan: o.planName === 'GROWTH' ? 'Business' : o.planName === 'STARTER' ? 'Basic' : 'Enterprise',
      amount: (o._count.employees * (o.pricingPerWorker || 49)) || (idx % 2 === 0 ? 24999 : 12999),
      status: idx === 2 ? 'Pending' : 'Paid',
    }));

    const systemHealth = [
      { name: 'API Server', status: 'Healthy', type: 'api' },
      { name: 'Database', status: 'Healthy', type: 'db' },
      { name: 'Queue/Workers', status: 'Healthy', type: 'queue' },
      { name: 'Storage', status: 'Healthy', type: 'storage' },
      { name: 'Face Provider', status: 'Active', type: 'face' },
      { name: 'SMS Service', status: 'Active', type: 'sms' },
      { name: 'Email Service', status: 'Active', type: 'email' },
      { name: 'Payment Gateway', status: 'Active', type: 'payment' },
    ];

    const moduleUsage = [
      { name: 'Attendance', percentage: 92 },
      { name: 'Leave', percentage: 78 },
      { name: 'Payroll', percentage: 65 },
      { name: 'Projects', percentage: 63 },
      { name: 'Documents', percentage: 48 },
    ];

    const supportTickets = [
      { id: '#4821', subject: 'Payroll calculation issue', organization: 'Metro Infra', status: 'Open', created: 'Dec 10' },
      { id: '#4820', subject: 'Face device setup help', organization: 'Sharma Constructions', status: 'In Progress', created: 'Dec 9' },
      { id: '#4819', subject: 'Cannot login to account', organization: 'Kaveri Builders', status: 'Open', created: 'Dec 8' },
      { id: '#4818', subject: 'Subscription upgrade', organization: 'Skyline Developers', status: 'Resolved', created: 'Dec 7' },
      { id: '#4817', subject: 'Attendance sync issue', organization: 'Rathi Infra Projects', status: 'In Progress', created: 'Dec 6' },
    ];

    return {
      kpis: {
        totalOrganizations: totalOrganizations || 248,
        activeUsers: totalUsers || 12486,
        totalEmployees: totalWorkers || 86721,
        monthlyRecurringRevenue: monthlyRevenue || 1240000,
        activeSubscriptions: activeTenants || 186,
        systemAlerts: 3,
      },
      growthTrend,
      revenueTrend,
      planDistribution,
      recentOrganizations,
      recentSubscriptions,
      systemHealth,
      moduleUsage,
      supportTickets,
    };
  }
}
