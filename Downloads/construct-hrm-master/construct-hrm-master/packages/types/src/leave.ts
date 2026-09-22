export enum LeaveStatus {
  PENDING = 'PENDING',
  SUPERVISOR_APPROVED = 'SUPERVISOR_APPROVED',
  HR_APPROVED = 'HR_APPROVED',
  REJECTED = 'REJECTED'
}

export interface LeaveType {
  id: string;
  organizationId: string;
  name: string;
  isPaid: boolean;
  requiresProof: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeaveRequest {
  id: string;
  organizationId: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: Date;
  endDate: Date;
  reason?: string | null;
  status: string;
  proofDocumentUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLeaveRequestDto {
  organizationId: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: Date;
  endDate: Date;
  reason?: string;
  proofDocumentUrl?: string;
}
