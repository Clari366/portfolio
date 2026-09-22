import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OnboardingController } from '../src/onboarding/onboarding.controller.js';
import { OnboardingService } from '../src/onboarding/onboarding.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator.js';

describe('Onboarding Module', () => {
  let controller: OnboardingController;
  let service: OnboardingService;
  let prisma: any;
  const reflector = new Reflector();

  const mockOrgId = 'org-123';
  const mockTemplateId = 'tpl-123';
  const mockEmployeeId = 'emp-123';
  const mockInstanceId = 'inst-123';
  const mockTaskId = 'task-123';

  beforeEach(async () => {
    prisma = {
      onboardingTemplate: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      onboardingInstance: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      onboardingTaskInstance: {
        findFirst: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      employee: {
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn((cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OnboardingController],
      providers: [
        OnboardingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    controller = module.get<OnboardingController>(OnboardingController);
    service = module.get<OnboardingService>(OnboardingService);
  });

  describe('RBAC Roles Decorator Metadata', () => {
    it('should have roles OWNER, HR_ADMIN, HR_MANAGER on template routes', () => {
      const getTemplatesRoles = reflector.get<string[]>(ROLES_KEY, controller.getTemplates);
      expect(getTemplatesRoles).toEqual(['OWNER', 'HR_ADMIN', 'HR_MANAGER']);

      const createTemplateRoles = reflector.get<string[]>(ROLES_KEY, controller.createTemplate);
      expect(createTemplateRoles).toEqual(['OWNER', 'HR_ADMIN', 'HR_MANAGER']);

      const getTemplateRoles = reflector.get<string[]>(ROLES_KEY, controller.getTemplate);
      expect(getTemplateRoles).toEqual(['OWNER', 'HR_ADMIN', 'HR_MANAGER']);

      const deleteTemplateRoles = reflector.get<string[]>(ROLES_KEY, controller.deleteTemplate);
      expect(deleteTemplateRoles).toEqual(['OWNER', 'HR_ADMIN', 'HR_MANAGER']);
    });

    it('should have roles OWNER, HR_ADMIN, HR_MANAGER, SUPERVISOR on instance creation', () => {
      const createInstanceRoles = reflector.get<string[]>(ROLES_KEY, controller.createInstance);
      expect(createInstanceRoles).toEqual(['OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR']);
    });
  });

  describe('Template Management', () => {
    it('GET /onboarding/templates - should return list of templates for the organization', async () => {
      const mockTemplates = [
        { id: 'tpl-1', name: 'Standard Site Induction', tasks: [] },
      ];
      prisma.onboardingTemplate.findMany.mockResolvedValue(mockTemplates);

      const result = await controller.getTemplates(mockOrgId);

      expect(prisma.onboardingTemplate.findMany).toHaveBeenCalledWith({
        where: { organizationId: mockOrgId },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
          _count: { select: { instances: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual(mockTemplates);
    });

    it('POST /onboarding/templates - should create a template with tasks', async () => {
      const createDto = {
        name: 'Electrician Onboarding',
        tasks: [
          { title: 'Safety Briefing', description: 'Mandatory HSE induction', isRequired: true },
          { title: 'Tool Checklist', isRequired: false },
        ],
      };
      const createdTemplate = { id: mockTemplateId, name: createDto.name, tasks: createDto.tasks };
      prisma.onboardingTemplate.create.mockResolvedValue(createdTemplate);

      const result = await controller.createTemplate(mockOrgId, createDto);

      expect(prisma.onboardingTemplate.create).toHaveBeenCalledWith({
        data: {
          organizationId: mockOrgId,
          name: 'Electrician Onboarding',
          tasks: {
            create: [
              { title: 'Safety Briefing', description: 'Mandatory HSE induction', isRequired: true },
              { title: 'Tool Checklist', description: null, isRequired: false },
            ],
          },
        },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
        },
      });
      expect(result).toEqual(createdTemplate);
    });

    it('POST /onboarding/templates - should reject empty template name', async () => {
      await expect(
        controller.createTemplate(mockOrgId, { name: '   ' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('GET /onboarding/templates/:id - should return template if found', async () => {
      const mockTemplate = { id: mockTemplateId, name: 'Template 1', tasks: [] };
      prisma.onboardingTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await controller.getTemplate(mockOrgId, mockTemplateId);

      expect(prisma.onboardingTemplate.findFirst).toHaveBeenCalledWith({
        where: { id: mockTemplateId, organizationId: mockOrgId },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
        },
      });
      expect(result).toEqual(mockTemplate);
    });

    it('GET /onboarding/templates/:id - should throw NotFoundException if not found', async () => {
      prisma.onboardingTemplate.findFirst.mockResolvedValue(null);

      await expect(
        controller.getTemplate(mockOrgId, 'non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });

    it('DELETE /onboarding/templates/:id - should delete existing template', async () => {
      const mockTemplate = { id: mockTemplateId, name: 'Template 1', tasks: [] };
      prisma.onboardingTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.onboardingTemplate.delete.mockResolvedValue(mockTemplate);

      const result = await controller.deleteTemplate(mockOrgId, mockTemplateId);

      expect(prisma.onboardingTemplate.delete).toHaveBeenCalledWith({
        where: { id: mockTemplateId },
      });
      expect(result).toEqual(mockTemplate);
    });
  });

  describe('Instance Management', () => {
    it('POST /onboarding/instances - should start onboarding and copy tasks', async () => {
      const mockEmployee = { id: mockEmployeeId, organizationId: mockOrgId, onboardingId: null };
      const mockTemplate = {
        id: mockTemplateId,
        organizationId: mockOrgId,
        tasks: [
          { id: 'tt-1', title: 'Submit ID Proof', description: 'Aadhar/PAN', isRequired: true },
          { id: 'tt-2', title: 'PPE Distribution', description: 'Boots, Helmet', isRequired: true },
        ],
      };
      const mockNewInstance = {
        id: mockInstanceId,
        templateId: mockTemplateId,
        status: 'IN_PROGRESS',
        tasks: [
          { id: 'ti-1', title: 'Submit ID Proof', status: 'PENDING', isRequired: true },
          { id: 'ti-2', title: 'PPE Distribution', status: 'PENDING', isRequired: true },
        ],
      };

      prisma.employee.findFirst.mockResolvedValue(mockEmployee);
      prisma.onboardingTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.onboardingInstance.create.mockResolvedValue(mockNewInstance);
      prisma.employee.update.mockResolvedValue({ ...mockEmployee, onboardingId: mockInstanceId });
      prisma.onboardingInstance.findUniqueOrThrow.mockResolvedValue(mockNewInstance);

      const result = await controller.createInstance(mockOrgId, {
        employeeId: mockEmployeeId,
        templateId: mockTemplateId,
      });

      expect(prisma.onboardingInstance.create).toHaveBeenCalledWith({
        data: {
          templateId: mockTemplateId,
          status: 'IN_PROGRESS',
          tasks: {
            create: [
              { title: 'Submit ID Proof', description: 'Aadhar/PAN', isRequired: true, status: 'PENDING' },
              { title: 'PPE Distribution', description: 'Boots, Helmet', isRequired: true, status: 'PENDING' },
            ],
          },
        },
      });

      expect(prisma.employee.update).toHaveBeenCalledWith({
        where: { id: mockEmployeeId },
        data: { onboardingId: mockInstanceId },
      });

      expect(result).toEqual(mockNewInstance);
    });

    it('POST /onboarding/instances - should reject if employee already has active onboarding', async () => {
      const mockEmployee = { id: mockEmployeeId, organizationId: mockOrgId, onboardingId: 'existing-inst' };
      prisma.employee.findFirst.mockResolvedValue(mockEmployee);
      prisma.onboardingInstance.findUnique.mockResolvedValue({ id: 'existing-inst', status: 'IN_PROGRESS' });

      await expect(
        controller.createInstance(mockOrgId, {
          employeeId: mockEmployeeId,
          templateId: mockTemplateId,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('GET /onboarding/instances - should list all instances for the organization', async () => {
      const mockInstances = [{ id: mockInstanceId, status: 'IN_PROGRESS' }];
      prisma.onboardingInstance.findMany.mockResolvedValue(mockInstances);

      const result = await controller.getInstances(mockOrgId);

      expect(prisma.onboardingInstance.findMany).toHaveBeenCalledWith({
        where: { template: { organizationId: mockOrgId } },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
          template: { select: { id: true, name: true } },
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              code: true,
              employmentType: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual(mockInstances);
    });

    it('GET /onboarding/instances/:id - should return single instance', async () => {
      const mockInstance = { id: mockInstanceId, status: 'IN_PROGRESS', tasks: [] };
      prisma.onboardingInstance.findFirst.mockResolvedValue(mockInstance);

      const result = await controller.getInstance(mockOrgId, mockInstanceId);

      expect(result).toEqual(mockInstance);
    });

    it('PATCH /onboarding/instances/:id/tasks/:taskId - should update task status', async () => {
      const mockInstance = { id: mockInstanceId, template: { organizationId: mockOrgId } };
      const mockTask = { id: mockTaskId, instanceId: mockInstanceId, status: 'PENDING' };
      const updatedTask = { ...mockTask, status: 'COMPLETED' };

      prisma.onboardingInstance.findFirst.mockResolvedValue(mockInstance);
      prisma.onboardingTaskInstance.findFirst.mockResolvedValue(mockTask);
      prisma.onboardingTaskInstance.update.mockResolvedValue(updatedTask);

      const result = await controller.updateTaskStatus(mockOrgId, mockInstanceId, mockTaskId, {
        status: 'COMPLETED',
      });

      expect(prisma.onboardingTaskInstance.update).toHaveBeenCalledWith({
        where: { id: mockTaskId },
        data: { status: 'COMPLETED' },
      });
      expect(result).toEqual(updatedTask);
    });

    it('PATCH /onboarding/instances/:id/tasks/:taskId - should reject invalid status', async () => {
      await expect(
        controller.updateTaskStatus(mockOrgId, mockInstanceId, mockTaskId, { status: 'INVALID' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('POST /onboarding/instances/:id/complete - should fail if required tasks are pending', async () => {
      const mockInstance = {
        id: mockInstanceId,
        status: 'IN_PROGRESS',
        tasks: [
          { id: 't1', title: 'Task 1', isRequired: true, status: 'COMPLETED' },
          { id: 't2', title: 'Task 2', isRequired: true, status: 'PENDING' },
          { id: 't3', title: 'Task 3', isRequired: false, status: 'SKIPPED' },
        ],
      };
      prisma.onboardingInstance.findFirst.mockResolvedValue(mockInstance);

      await expect(controller.completeInstance(mockOrgId, mockInstanceId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('POST /onboarding/instances/:id/complete - should mark complete when all required tasks done', async () => {
      const mockInstance = {
        id: mockInstanceId,
        status: 'IN_PROGRESS',
        tasks: [
          { id: 't1', title: 'Task 1', isRequired: true, status: 'COMPLETED' },
          { id: 't2', title: 'Task 2', isRequired: true, status: 'COMPLETED' },
          { id: 't3', title: 'Task 3', isRequired: false, status: 'SKIPPED' },
        ],
      };
      const completedInstance = { ...mockInstance, status: 'COMPLETED' };

      prisma.onboardingInstance.findFirst.mockResolvedValue(mockInstance);
      prisma.onboardingInstance.update.mockResolvedValue(completedInstance);

      const result = await controller.completeInstance(mockOrgId, mockInstanceId);

      expect(prisma.onboardingInstance.update).toHaveBeenCalledWith({
        where: { id: mockInstanceId },
        data: { status: 'COMPLETED' },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
          template: true,
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              code: true,
              employmentType: true,
              status: true,
            },
          },
        },
      });
      expect(result.status).toBe('COMPLETED');
    });
  });
});
