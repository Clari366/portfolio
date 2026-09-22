export enum PunchType {
  IN = 'IN',
  OUT = 'OUT',
  BREAK_START = 'BREAK_START',
  BREAK_END = 'BREAK_END',
  LUNCH_START = 'LUNCH_START',
  LUNCH_END = 'LUNCH_END'
}

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  HALF_DAY = 'HALF_DAY',
  LATE = 'LATE',
  OVERTIME = 'OVERTIME'
}

export enum ExceptionType {
  LATE_IN = 'LATE_IN',
  EARLY_OUT = 'EARLY_OUT',
  MISSED_PUNCH = 'MISSED_PUNCH',
  OVERTIME = 'OVERTIME'
}

export interface TimePunch {
  id: string;
  organizationId: string;
  employeeId: string;
  punchType: string;
  punchTime: Date;
  latitude?: number | null;
  longitude?: number | null;
  siteId?: string | null;
  deviceInfo?: string | null;
  isVerified: boolean;
  createdAt: Date;
}

export interface DailyAttendance {
  id: string;
  organizationId: string;
  employeeId: string;
  date: Date;
  rosterId?: string | null;
  firstPunchIn?: Date | null;
  lastPunchOut?: Date | null;
  totalMinutes: number;
  breakMinutes: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttendanceException {
  id: string;
  organizationId: string;
  dailyAttendanceId: string;
  type: string;
  minutes: number;
  status: string;
  resolvedBy?: string | null;
  resolvedAt?: Date | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PunchRequest {
  employeeId: string;
  punchType: PunchType;
  latitude?: number;
  longitude?: number;
  siteId?: string;
  deviceInfo?: string;
}
