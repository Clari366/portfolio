export interface ComplianceRule {
  id: string;
  organizationId?: string | null;
  name: string;
  code: string;
  ruleType: string;
  state?: string | null;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  parameters: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EPFResult {
  epfEmployee: number;
  epfEmployer: number;
  epsEmployer: number;
  edliEmployer: number;
  epfAdminCharges: number;
}

export interface ESIResult {
  esiEmployee: number;
  esiEmployer: number;
}

export interface SalaryStructure {
  id: string;
  organizationId: string;
  name: string;
  description?: string | null;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface SalaryComponent {
  id: string;
  salaryStructureId: string;
  name: string;
  type: string;
  calculationType: string;
  value: number;
  percentageOf?: string | null;
  isStatutory: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
