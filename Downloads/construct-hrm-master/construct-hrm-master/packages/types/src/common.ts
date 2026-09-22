export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiError {
  statusCode: number;
  message: string;
  errors?: Record<string, string[]>;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface SoftDeletable {
  deletedAt?: Date | null;
}
