export enum EmployeeStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  TERMINATED = 'TERMINATED'
}

export enum EmploymentType {
  DIRECT = 'DIRECT',
  CONTRACTOR = 'CONTRACTOR'
}

export interface Employee {
  id: string;
  organizationId: string;
  branchId?: string | null;
  departmentId?: string | null;
  contractorId?: string | null;
  tradeId?: string | null;
  salaryStructureId?: string | null;
  code: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: string;
  employmentType: string;
  dailyRate: number;
  onboardingId?: string | null;
  uanNumber?: string | null;
  esiNumber?: string | null;
  panNumber?: string | null;
  aadharNumber?: string | null;
  bankAccountNumber?: string | null;
  bankIfscCode?: string | null;
  dateOfJoining?: Date | null;
  dateOfBirth?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface CreateEmployeeDto {
  organizationId: string;
  code: string;
  firstName: string;
  lastName: string;
  status: string;
  employmentType: string;
  dailyRate?: number;
  phone?: string;
  branchId?: string;
  departmentId?: string;
}

export interface UpdateEmployeeDto extends Partial<CreateEmployeeDto> {
  id: string;
}
