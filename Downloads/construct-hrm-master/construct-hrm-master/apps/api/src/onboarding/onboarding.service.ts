import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateTaskTemplateInput {
  title: string;
  description?: string;
  isRequired?: boolean;
}

export interface CreateTemplateInput {
  name: string;
  tasks?: CreateTaskTemplateInput[];
}

export interface CreateInstanceInput {
  employeeId: string;
  templateId: string;
}

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List all onboarding templates for an organization
   */
  async findAllTemplates(organizationId: string) {
    return this.prisma.onboardingTemplate.findMany({
      where: { organizationId },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: { instances: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Create an onboarding template with tasks
   */
  async createTemplate(organizationId: string, data: CreateTemplateInput) {
    if (!data?.name || typeof data.name !== 'string' || data.name.trim() === '') {
      throw new BadRequestException('Template name is required');
    }

    const tasksData = Array.isArray(data.tasks)
      ? data.tasks.map((task, index) => {
          if (!task.title || typeof task.title !== 'string' || task.title.trim() === '') {
            throw new BadRequestException(`Task at index ${index} must have a title`);
          }
          return {
            title: task.title.trim(),
            description: task.description ? task.description.trim() : null,
            isRequired: task.isRequired !== undefined ? Boolean(task.isRequired) : true,
          };
        })
      : [];

    return this.prisma.onboardingTemplate.create({
      data: {
        organizationId,
        name: data.name.trim(),
        tasks:
          tasksData.length > 0
            ? {
                create: tasksData,
              }
            : undefined,
      },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  /**
   * Get a single onboarding template by ID
   */
  async findTemplateById(organizationId: string, id: string) {
    const template = await this.prisma.onboardingTemplate.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!template) {
      throw new NotFoundException(`Onboarding template with ID ${id} not found`);
    }

    return template;
  }

  /**
   * Delete an onboarding template
   */
  async deleteTemplate(organizationId: string, id: string) {
    await this.findTemplateById(organizationId, id);

    return this.prisma.onboardingTemplate.delete({
      where: { id },
    });
  }

  /**
   * Start onboarding for an employee by instantiating a template and copying tasks
   */
  async createInstance(organizationId: string, data: CreateInstanceInput) {
    if (!data?.employeeId || !data?.templateId) {
      throw new BadRequestException('employeeId and templateId are required');
    }

    // Verify employee exists within the organization
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: data.employeeId,
        organizationId,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${data.employeeId} not found in this organization`);
    }

    // Check if the employee already has an active onboarding instance
    if (employee.onboardingId) {
      const existingInstance = await this.prisma.onboardingInstance.findUnique({
        where: { id: employee.onboardingId },
      });
      if (existingInstance && existingInstance.status === 'IN_PROGRESS') {
        throw new BadRequestException('Employee already has an active onboarding process in progress');
      }
    }

    // Verify template exists within the organization and fetch its task templates
    const template = await this.prisma.onboardingTemplate.findFirst({
      where: {
        id: data.templateId,
        organizationId,
      },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!template) {
      throw new NotFoundException(`Onboarding template with ID ${data.templateId} not found in this organization`);
    }

    // Create the onboarding instance and copy all task templates into task instances
    return this.prisma.$transaction(async (tx) => {
      const instance = await tx.onboardingInstance.create({
        data: {
          templateId: template.id,
          status: 'IN_PROGRESS',
          tasks: {
            create: template.tasks.map((task) => ({
              title: task.title,
              description: task.description,
              isRequired: task.isRequired,
              status: 'PENDING',
            })),
          },
        },
      });

      // Link onboarding instance to employee
      await tx.employee.update({
        where: { id: employee.id },
        data: { onboardingId: instance.id },
      });

      return tx.onboardingInstance.findUniqueOrThrow({
        where: { id: instance.id },
        include: {
          tasks: {
            orderBy: { createdAt: 'asc' },
          },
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
    });
  }

  /**
   * List all onboarding instances for an organization
   */
  async findAllInstances(organizationId: string) {
    return this.prisma.onboardingInstance.findMany({
      where: {
        template: {
          organizationId,
        },
      },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
        template: {
          select: {
            id: true,
            name: true,
          },
        },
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
  }

  /**
   * Get an onboarding instance with tasks and employee details
   */
  async findInstanceById(organizationId: string, id: string) {
    const instance = await this.prisma.onboardingInstance.findFirst({
      where: {
        id,
        template: {
          organizationId,
        },
      },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
        template: true,
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            code: true,
            employmentType: true,
            status: true,
            phone: true,
          },
        },
      },
    });

    if (!instance) {
      throw new NotFoundException(`Onboarding instance with ID ${id} not found`);
    }

    return instance;
  }

  /**
   * Update task status (PENDING, COMPLETED, SKIPPED)
   */
  async updateTaskStatus(
    organizationId: string,
    instanceId: string,
    taskId: string,
    status: string,
  ) {
    const normalizedStatus = status ? status.trim().toUpperCase() : '';
    const validStatuses = ['PENDING', 'COMPLETED', 'SKIPPED'];

    if (!validStatuses.includes(normalizedStatus)) {
      throw new BadRequestException(
        `Status must be one of: ${validStatuses.join(', ')}`,
      );
    }

    // Ensure instance exists and belongs to the organization
    await this.findInstanceById(organizationId, instanceId);

    // Ensure task belongs to this instance
    const task = await this.prisma.onboardingTaskInstance.findFirst({
      where: {
        id: taskId,
        instanceId,
      },
    });

    if (!task) {
      throw new NotFoundException(
        `Task with ID ${taskId} not found for this onboarding instance`,
      );
    }

    return this.prisma.onboardingTaskInstance.update({
      where: { id: taskId },
      data: { status: normalizedStatus },
    });
  }

  /**
   * Mark onboarding complete after validating that all required tasks are done
   */
  async completeInstance(organizationId: string, id: string) {
    const instance = await this.findInstanceById(organizationId, id);

    if (instance.status === 'COMPLETED') {
      throw new BadRequestException('Onboarding instance is already marked as COMPLETED');
    }

    // Validate that all required tasks are completed
    const incompleteRequiredTasks = instance.tasks.filter(
      (task) => task.isRequired && task.status !== 'COMPLETED',
    );

    if (incompleteRequiredTasks.length > 0) {
      const pendingTitles = incompleteRequiredTasks
        .map((t) => `"${t.title}" (${t.status})`)
        .join(', ');
      throw new BadRequestException(
        `Cannot complete onboarding. The following required task(s) are not completed: ${pendingTitles}`,
      );
    }

    return this.prisma.onboardingInstance.update({
      where: { id },
      data: { status: 'COMPLETED' },
      include: {
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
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
  }
}
