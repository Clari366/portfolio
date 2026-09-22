# 08. API Consumption Layer
# Construction Workforce HRM

## 1. Overview
The frontend communicates with the NestJS backend via a standardized REST API (`/api/v1`). To maintain type safety and avoid manual duplication, the frontend API layer is structured hierarchically using Axios and heavily relies on shared TypeScript interfaces.

## 2. HTTP Client Configuration (Axios)
A singleton Axios instance is configured to handle base URLs, timeout settings, and standard headers.

### Interceptors
1.  **Request Interceptor (Auth):** Automatically attaches the `Authorization: Bearer <token>` and `x-organization-id: <org_id>` headers to every outgoing request.
2.  **Response Interceptor (Token Refresh):** If a `401 Unauthorized` is returned and the token is expired, the interceptor pauses the queue, attempts a silent token refresh via `/auth/refresh`, updates the token, and replays the queued requests. If the refresh fails, it triggers a forced logout.
3.  **Response Interceptor (Error Mapping):** Catches all API errors and formats them into a standard `AppError` object (containing `code`, `message`, and `details`), preventing raw stack traces from reaching the UI.

## 3. API Service Modules
API calls are grouped into domain-specific service files matching the backend controllers.

```text
src/lib/api/
├── authApi.ts
├── employeeApi.ts
├── projectApi.ts
├── attendanceApi.ts
├── payrollApi.ts
└── ...
```

### Example Service Implementation
```typescript
// src/lib/api/attendanceApi.ts
import { apiClient } from './client';
import { AttendanceRecord, CheckInPayload } from '../types';

export const attendanceApi = {
  getToday: async (siteId?: string): Promise<AttendanceRecord[]> => {
    const { data } = await apiClient.get('/attendance/today', { params: { siteId } });
    return data.data; // Assuming backend envelope { success, data, message }
  },

  checkIn: async (payload: CheckInPayload): Promise<void> => {
    await apiClient.post('/attendance/check-in', payload);
  }
};
```

## 4. Integration with TanStack Query
The API service methods are wrapped in custom React hooks to provide seamless integration with components.

```typescript
// src/lib/hooks/queries/useAttendance.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { attendanceApi } from '../../api/attendanceApi';

export const useTodayAttendance = (siteId?: string) => {
  return useQuery({
    queryKey: ['attendance', 'today', siteId],
    queryFn: () => attendanceApi.getToday(siteId),
  });
};

export const useCheckIn = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.checkIn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
};
```

## 5. Type Safety & Contract Sync
*   **DTOs:** The frontend `src/lib/types/` directory mirrors the backend Data Transfer Objects (DTOs) and Entities.
*   **Enums:** Construction trades, shift types, and attendance statuses (e.g., `WORKING`, `ON_LUNCH`) are strictly typed to prevent string-matching bugs.
*   **Code Generation:** Ideally, OpenAPI (Swagger) specs from the NestJS backend are used to auto-generate the base Axios clients and types using tools like `orval` or `openapi-typescript-codegen` to ensure the frontend is always in sync with the backend contract.
