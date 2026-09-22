import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, canAccessPage } from '../../lib/AuthContext';
import { ShieldAlert, ArrowLeft, LogOut, KeyRound } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  page: string;
  pageTitle?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  page,
  pageTitle = page,
}) => {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs tracking-wider uppercase text-slate-500 font-medium">
            Verifying Role Credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const userRole = user.role || 'EMPLOYEE';
  const hasAccess = canAccessPage(userRole, page);

  if (!hasAccess) {
    const formattedRole = userRole.replace(/_/g, ' ');
    const homeRoute =
      userRole === 'PLATFORM_ADMIN'
        ? '/platform'
        : userRole === 'SUPERVISOR'
        ? '/supervisor/crew'
        : userRole === 'CONTRACTOR'
        ? '/contractor/portal'
        : userRole === 'EMPLOYEE'
        ? '/portal'
        : '/dashboard';

    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 bg-slate-950/40">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <ShieldAlert size={36} />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-950/60 border border-red-800 text-red-300 uppercase tracking-wider">
              <KeyRound size={12} />
              403 Forbidden
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Access Restricted</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Your account currently holds the{' '}
              <span className="text-amber-400 font-semibold uppercase">{formattedRole}</span> role,
              which does not have authorization to access the{' '}
              <span className="text-white font-medium capitalize">
                {pageTitle.replace(/-/g, ' ')}
              </span>{' '}
              module.
            </p>
          </div>

          <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800/80 text-left space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <span className="text-slate-500">Authenticated User:</span>
              <span className="text-slate-200 font-medium">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assigned Role:</span>
              <span className="text-amber-400 font-mono font-semibold">{userRole}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Security Boundary:</span>
              <span className="text-slate-200">Strict Multi-Tenant RBAC</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              onClick={() => navigate(homeRoute)}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
            >
              <ArrowLeft size={16} />
              Return to My Designated Portal
            </button>
            <button
              onClick={logout}
              className="w-full py-2 px-4 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-slate-800 transition-colors flex items-center justify-center gap-1.5"
            >
              <LogOut size={14} />
              Sign in with a different role
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
