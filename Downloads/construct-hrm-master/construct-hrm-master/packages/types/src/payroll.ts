export enum PayrollStatus {
  DRAFT = 'DRAFT',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED'
}

export interface PayrollRun {
  id: string;
  organizationId: string;
  periodStart: Date;
  periodEnd: Date;
  processedBy?: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Payslip {
  id: string;
  organizationId: string;
  payrollRunId: string;
  employeeId: string;
  basePay: number;
  overtimePay: number;
  leaveDeductions: number;
  advances: number;
  otherDeductions: number;
  epfEmployee: number;
  epfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  professionalTax: number;
  tds: number;
  grossPay: number;
  netPay: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Advance {
  id: string;
  organizationId: string;
  employeeId: string;
  amount: number;
  dateGiven: Date;
  reason?: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GeneratePayrollDto {
  organizationId: string;
  periodStart: Date;
  periodEnd: Date;
}
