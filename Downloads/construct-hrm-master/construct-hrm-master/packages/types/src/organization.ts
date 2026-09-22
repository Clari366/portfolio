export enum UserRole {
  OWNER = 'OWNER',
  PLATFORM_SUPER_ADMIN = 'PLATFORM_SUPER_ADMIN',
  HR_ADMIN = 'HR_ADMIN',
  HR_MANAGER = 'HR_MANAGER',
  PAYROLL_ADMIN = 'PAYROLL_ADMIN',
  FINANCE = 'FINANCE',
  PROJECT_MANAGER = 'PROJECT_MANAGER',
  SITE_MANAGER = 'SITE_MANAGER',
  SUPERVISOR = 'SUPERVISOR',
  SAFETY_OFFICER = 'SAFETY_OFFICER',
  RECRUITER = 'RECRUITER',
  CONTRACTOR = 'CONTRACTOR',
  EMPLOYEE = 'EMPLOYEE',
  WORKER = 'WORKER',
}

export interface Organization {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}
