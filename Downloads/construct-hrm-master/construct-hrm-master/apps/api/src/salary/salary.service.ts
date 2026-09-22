import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ComponentInput {
  name: string;
  type: 'EARNING' | 'DEDUCTION';
  calculationType: 'FIXED' | 'PERCENTAGE';
  value: number;
  percentageOf?: string;
  isStatutory: boolean;
  sortOrder: number;
}

@Injectable()
export class SalaryService {
  constructor(private readonly prisma: PrismaService) {}

  async createStructure(
    orgId: string,
    data: { name: string; description?: string; effectiveFrom: string; components: ComponentInput[] },
  ) {
    return this.prisma.salaryStructure.create({
      data: {
        organizationId: orgId,
        name: data.name,
        description: data.description,
        effectiveFrom: new Date(data.effectiveFrom),
        isActive: true,
        components: {
          create: data.components.map((c) => ({
            name: c.name,
            type: c.type,
            calculationType: c.calculationType,
            value: c.value,
            percentageOf: c.percentageOf,
            isStatutory: c.isStatutory,
            sortOrder: c.sortOrder,
          })),
        },
      },
      include: {
        components: true,
      },
    });
  }

  async findAllStructures(orgId: string) {
    return this.prisma.salaryStructure.findMany({
      where: { organizationId: orgId },
      include: { components: true },
    });
  }

  async findOneStructure(orgId: string, structureId: string) {
    const structure = await this.prisma.salaryStructure.findFirst({
      where: { id: structureId, organizationId: orgId },
      include: { components: true },
    });
    if (!structure) {
      throw new NotFoundException('Salary structure not found');
    }
    return structure;
  }

  async updateStructure(orgId: string, structureId: string, data: any) {
    await this.findOneStructure(orgId, structureId);
    return this.prisma.salaryStructure.update({
      where: { id: structureId },
      data,
    });
  }

  async deactivateStructure(orgId: string, structureId: string) {
    await this.findOneStructure(orgId, structureId);
    return this.prisma.salaryStructure.update({
      where: { id: structureId },
      data: {
        isActive: false,
        effectiveTo: new Date(),
      },
    });
  }

  async addComponent(structureId: string, data: ComponentInput) {
    return this.prisma.salaryComponent.create({
      data: {
        salaryStructureId: structureId,
        name: data.name,
        type: data.type,
        calculationType: data.calculationType,
        value: data.value,
        percentageOf: data.percentageOf,
        isStatutory: data.isStatutory,
        sortOrder: data.sortOrder,
      },
    });
  }

  async removeComponent(componentId: string) {
    return this.prisma.salaryComponent.delete({
      where: { id: componentId },
    });
  }

  async calculateCTCBreakdown(orgId: string, structureId: string, grossSalary: number) {
    const structure = await this.findOneStructure(orgId, structureId);
    
    const computedValues = new Map<string, number>();
    computedValues.set('CTC', grossSalary);
    
    const sortedComponents = structure.components.sort((a, b) => a.sortOrder - b.sortOrder);
    
    // First pass to calculate all non-balancing figures
    let nonBalancingEarnings = 0;
    for (const comp of sortedComponents) {
      if (comp.name === 'Special Allowance') continue;
      
      let amount = 0;
      if (comp.calculationType === 'FIXED') {
        amount = comp.value;
      } else if (comp.calculationType === 'PERCENTAGE') {
        let base = 0;
        if (comp.percentageOf) {
          const refs = comp.percentageOf.split('+').map(r => r.trim());
          for (const ref of refs) {
            if (ref === 'CTC') base += grossSalary;
            else base += (computedValues.get(ref) || 0);
          }
        }
        amount = (base * comp.value) / 100;
      }
      
      computedValues.set(comp.name, amount);
      if (comp.type === 'EARNING') {
        nonBalancingEarnings += amount;
      }
    }

    // Special Allowance as balancing figure
    const specialAllowance = sortedComponents.find(c => c.name === 'Special Allowance');
    if (specialAllowance) {
       let amount = grossSalary - nonBalancingEarnings;
       if (amount < 0) amount = 0;
       computedValues.set('Special Allowance', amount);
    }
    
    let totalEarnings = 0;
    let totalDeductions = 0;
    const results = [];
    
    for (const comp of sortedComponents) {
      let amount = computedValues.get(comp.name) || 0;
      
      if (comp.type === 'DEDUCTION' && comp.calculationType === 'PERCENTAGE' && comp.percentageOf) {
          let base = 0;
          const refs = comp.percentageOf.split('+').map(r => r.trim());
          for (const ref of refs) {
            if (ref === 'CTC') base += grossSalary;
            else base += (computedValues.get(ref) || 0);
          }
          amount = (base * comp.value) / 100;
          computedValues.set(comp.name, amount);
      }

      if (comp.type === 'EARNING') {
        totalEarnings += amount;
      } else if (comp.type === 'DEDUCTION') {
        totalDeductions += amount;
      }
      
      results.push({
        id: comp.id,
        name: comp.name,
        type: comp.type,
        amount,
      });
    }
    
    return {
      components: results,
      totalEarnings,
      totalDeductions,
      netSalary: totalEarnings - totalDeductions,
    };
  }

  async assignToEmployee(orgId: string, employeeId: string, structureId: string) {
    return this.prisma.employee.update({
      where: { id: employeeId, organizationId: orgId },
      data: { salaryStructureId: structureId },
    });
  }

  async createStandardIndianTemplate(orgId: string) {
    return this.createStructure(orgId, {
      name: 'Standard Indian CTC Structure',
      description: 'Standard salary structure for Indian employees',
      effectiveFrom: new Date().toISOString(),
      components: [
        {
          name: 'Basic',
          type: 'EARNING',
          calculationType: 'PERCENTAGE',
          value: 50,
          percentageOf: 'CTC',
          isStatutory: false,
          sortOrder: 1,
        },
        {
          name: 'DA',
          type: 'EARNING',
          calculationType: 'PERCENTAGE',
          value: 10,
          percentageOf: 'Basic',
          isStatutory: false,
          sortOrder: 2,
        },
        {
          name: 'HRA',
          type: 'EARNING',
          calculationType: 'PERCENTAGE',
          value: 40,
          percentageOf: 'Basic',
          isStatutory: false,
          sortOrder: 3,
        },
        {
          name: 'Conveyance Allowance',
          type: 'EARNING',
          calculationType: 'FIXED',
          value: 1600,
          isStatutory: false,
          sortOrder: 4,
        },
        {
          name: 'Medical Allowance',
          type: 'EARNING',
          calculationType: 'FIXED',
          value: 1250,
          isStatutory: false,
          sortOrder: 5,
        },
        {
          name: 'Special Allowance',
          type: 'EARNING',
          calculationType: 'FIXED',
          value: 0,
          isStatutory: false,
          sortOrder: 6,
        },
        {
          name: 'EPF',
          type: 'DEDUCTION',
          calculationType: 'PERCENTAGE',
          value: 12,
          percentageOf: 'Basic + DA',
          isStatutory: true,
          sortOrder: 7,
        },
        {
          name: 'Professional Tax',
          type: 'DEDUCTION',
          calculationType: 'FIXED',
          value: 200,
          isStatutory: true,
          sortOrder: 8,
        },
      ]
    });
  }
}
