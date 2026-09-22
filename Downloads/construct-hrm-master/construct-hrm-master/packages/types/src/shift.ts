export interface ShiftTemplate {
  id: string;
  organizationId: string;
  name: string;
  startTime: string;
  endTime: string;
  gracePeriod: number;
  lunchDuration: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface Roster {
  id: string;
  organizationId: string;
  shiftTemplateId: string;
  employeeId: string;
  date: Date;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateShiftTemplateDto {
  organizationId: string;
  name: string;
  startTime: string;
  endTime: string;
  gracePeriod: number;
  lunchDuration: number;
}

export interface CreateRosterDto {
  organizationId: string;
  shiftTemplateId: string;
  employeeId: string;
  date: Date;
  status: string;
}
