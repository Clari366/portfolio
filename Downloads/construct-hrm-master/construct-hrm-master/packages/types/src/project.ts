export enum ProjectStatus {
  PLANNING = 'PLANNING',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  ON_HOLD = 'ON_HOLD'
}

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  status: string;
  startDate?: Date | null;
  endDate?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface Site {
  id: string;
  projectId: string;
  name: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusMeters?: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface Zone {
  id: string;
  siteId: string;
  name: string;
  description?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface CreateProjectDto {
  organizationId: string;
  name: string;
  code: string;
  status: string;
  startDate?: Date;
  endDate?: Date;
}

export interface UpdateProjectDto extends Partial<CreateProjectDto> {
  id: string;
}
