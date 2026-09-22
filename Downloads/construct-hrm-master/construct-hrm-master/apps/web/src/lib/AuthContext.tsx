import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { apiClient } from './api-client';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  organizationId: string;
  organizationName?: string;
  role: string;
}

// Role capabilities for permission inheritance
const ROLE_PERMISSIONS: Record<string, string[]> = {
  PLATFORM_ADMIN: ['*'],
  OWNER: ['*'],
  HR_ADMIN: ['HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE', 'SUPERVISOR', 'EMPLOYEE'],
  PAYROLL_ADMIN: ['PAYROLL_ADMIN', 'HR_ADMIN', 'FINANCE', 'SUPERVISOR', 'EMPLOYEE'],
  HR_MANAGER: ['HR_MANAGER', 'SUPERVISOR', 'EMPLOYEE'],
  PROJECT_MANAGER: ['PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR'],
  SITE_MANAGER: ['SITE_MANAGER', 'SUPERVISOR'],
  SUPERVISOR: ['SUPERVISOR', 'EMPLOYEE'],
  CONTRACTOR: ['CONTRACTOR'],
  EMPLOYEE: ['EMPLOYEE', 'WORKER'],
};

// Pages accessible by each role
export const ROLE_PAGE_ACCESS: Record<string, string[]> = {
  PLATFORM_ADMIN: ['platform', 'dashboard', 'notifications'],
  OWNER: ['*'],
  HR_ADMIN: [
    'dashboard', 'employees', 'contractors', 'payroll', 'salary', 'planning',
    'attendance', 'muster', 'leave', 'exceptions', 'approvals', 'documents',
    'notifications', 'settings', 'onboarding', 'offboarding', 'assets', 'training',
    'certifications', 'projects', 'shifts', 'shift-swap', 'audit', 'kiosk', 'simulator',
    'supervisor-crew', 'contractor-portal', 'worker-portal',
    'work-assignments', 'locations', 'overtime', 'compliance', 'reports'
  ],
  PAYROLL_ADMIN: [
    'dashboard', 'employees', 'contractors', 'payroll', 'salary', 'planning',
    'attendance', 'muster', 'leave', 'exceptions', 'approvals', 'documents',
    'notifications', 'settings', 'compliance', 'overtime', 'reports'
  ],
  HR_MANAGER: [
    'dashboard', 'employees', 'onboarding', 'offboarding', 'documents',
    'leave', 'attendance', 'muster', 'approvals', 'notifications', 'training',
    'certifications', 'shifts', 'shift-swap', 'work-assignments', 'compliance', 'overtime', 'reports'
  ],
  PROJECT_MANAGER: [
    'dashboard', 'projects', 'planning', 'contractors', 'shifts', 'shift-swap',
    'attendance', 'muster', 'approvals', 'notifications', 'assets',
    'work-assignments', 'locations', 'overtime', 'reports'
  ],
  SITE_MANAGER: [
    'dashboard', 'projects', 'contractors', 'shifts', 'shift-swap',
    'attendance', 'muster', 'kiosk', 'simulator', 'exceptions',
    'approvals', 'assets', 'notifications', 'supervisor-crew',
    'work-assignments', 'locations', 'overtime'
  ],
  SUPERVISOR: [
    'dashboard', 'supervisor-crew', 'shifts', 'shift-swap', 'attendance',
    'exceptions', 'leave', 'approvals', 'notifications', 'kiosk', 'simulator',
    'training', 'certifications', 'onboarding', 'worker-portal',
    'work-assignments', 'locations', 'overtime'
  ],
  CONTRACTOR: [
    'dashboard', 'contractor-portal', 'attendance', 'notifications'
  ],
  EMPLOYEE: [
    'dashboard', 'worker-portal', 'attendance', 'leave', 'documents', 'notifications', 'shift-swap', 'overtime'
  ],
};

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  hasRole: (...roles: string[]) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const data = await apiClient<any>('/auth/me');
      
      // Determine canonical role strictly from authenticated backend identity
      let effectiveRole = 'EMPLOYEE';
      if (data.email === 'platform.admin@construction.com') {
        effectiveRole = 'PLATFORM_ADMIN';
      } else if (data.role) {
        effectiveRole = data.role;
      } else if (data.memberships?.[0]?.role) {
        effectiveRole = data.memberships[0].role;
      }

      setUser({
        id: data.id,
        email: data.email,
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        organizationId: data.organizationId || data.memberships?.[0]?.organizationId || '',
        organizationName: data.organizationName || data.memberships?.[0]?.organization?.name || '',
        role: effectiveRole,
      });
    } catch {
      localStorage.removeItem('token');
      localStorage.removeItem('orgId');
      localStorage.removeItem('activePersona');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const login = async (email: string, password: string) => {
    localStorage.removeItem('activePersona');
    const data = await apiClient<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    } as any);
    localStorage.setItem('token', data.access_token || data.token);
    if (data.organizationId) {
      localStorage.setItem('orgId', data.organizationId);
    }
    await fetchUser();
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('orgId');
    localStorage.removeItem('activePersona');
    setUser(null);
    window.location.href = '/login';
  };

  const hasRole = (...roles: string[]) => {
    if (!user) return false;
    if (user.role === 'OWNER' || user.role === 'PLATFORM_ADMIN') return true;
    const effectiveRoles = ROLE_PERMISSIONS[user.role] || [];
    if (effectiveRoles.includes('*')) return true;
    return roles.some((r) => r === user.role || effectiveRoles.includes(r));
  };

  const hasAnyRole = (roles: string[]) => hasRole(...roles);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        hasRole,
        hasAnyRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function canAccessPage(role: string, page: string): boolean {
  if (role === 'OWNER') return true;
  const access = ROLE_PAGE_ACCESS[role];
  if (!access) return false;
  if (access.includes('*')) return true;
  return access.includes(page);
}
