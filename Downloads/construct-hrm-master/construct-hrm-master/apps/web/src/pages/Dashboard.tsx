import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../lib/AuthContext';
import { apiClient } from '../lib/api-client';
import { HrAdminDashboard } from '../components/dashboard/hr/HrAdminDashboard';
import { PayrollAdminDashboard } from '../components/dashboard/payroll/PayrollAdminDashboard';
import { ProjectManagerDashboard } from '../components/dashboard/pm/ProjectManagerDashboard';
import { SupervisorDashboard } from '../components/dashboard/supervisor/SupervisorDashboard';
import { DashboardHero } from '../components/dashboard/DashboardHero';
import { DashboardKpis } from '../components/dashboard/DashboardKpis';
import { AttendanceChartCard } from '../components/dashboard/AttendanceChartCard';
import { WorkforceDonutCard } from '../components/dashboard/WorkforceDonutCard';
import { LabourCostProgressCard } from '../components/dashboard/LabourCostProgressCard';
import { ProjectStatusCard } from '../components/dashboard/ProjectStatusCard';
import { AttendanceExceptionsCard } from '../components/dashboard/AttendanceExceptionsCard';
import { PendingLeaveCard } from '../components/dashboard/PendingLeaveCard';
import { DashboardBottomRow } from '../components/dashboard/DashboardBottomRow';
import { RefreshCw, Filter, Calendar } from 'lucide-react';

export function Dashboard() {
  const { user } = useAuth();
  const role = user?.role || 'OWNER';
  const isSupervisor = role === 'SUPERVISOR';
  const isProjectManager = role === 'PROJECT_MANAGER';
  const isPayrollAdmin = role === 'PAYROLL_ADMIN';
  const isHrAdmin = role === 'HR_ADMIN' || role === 'HR_MANAGER';

  const firstName = user?.firstName || 'Organization Admin';
  const orgName = user?.organizationName || 'Apex Builders & Infrastructure Ltd';

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0],
  );

  const { data: projects = [] } = useQuery({
    queryKey: ['dashboard-projects'],
    queryFn: async () => apiClient<any[]>('/projects'),
    enabled: !isSupervisor && !isProjectManager && !isPayrollAdmin && !isHrAdmin,
  });

  const { data: summary, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-summary', selectedProjectId, selectedDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedProjectId) params.set('projectId', selectedProjectId);
      if (selectedDate) params.set('date', selectedDate);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return apiClient<any>(`/organizations/dashboard/summary${qs}`);
    },
    enabled: !isSupervisor && !isProjectManager && !isPayrollAdmin && !isHrAdmin,
  });

  // Color palette for dynamic trade slices
  const sliceColors = ['#10b981', '#0ea5e9', '#a855f7', '#f59e0b', '#64748b', '#3b82f6'];
  const mappedSlices = summary?.workforceByTrade?.length
    ? summary.workforceByTrade.map((t: any, idx: number) => ({
        name: t.trade || t.name,
        count: t.count,
        percentage: summary.totalWorkforce
          ? Math.round((t.count / summary.totalWorkforce) * 100)
          : 0,
        color: sliceColors[idx % sliceColors.length],
      }))
    : undefined;

  const barColors = ['bg-blue-600', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-slate-400'];
  const mappedCosts = summary?.projects?.length
    ? summary.projects.map((p: any, idx: number) => ({
        name: p.name,
        amount: `₹ ${((p.workforceCount * 18000) / 100000).toFixed(1)}L`,
        percentage: Math.min(
          100,
          Math.max(15, Math.round((p.workforceCount / (summary?.totalWorkforce || 1)) * 100)),
        ),
        barColor: barColors[idx % barColors.length],
      }))
    : undefined;

  const mappedProjects = summary?.projects?.length
    ? summary.projects.map((p: any) => ({
        name: p.name,
        progress: p.status === 'ACTIVE' ? 72 : 100,
        workforce: p.workforceCount,
        cost: `₹ ${((p.workforceCount * 18000) / 100000).toFixed(1)}L`,
        status: (p.status === 'ACTIVE' ? 'On Track' : 'Delayed') as 'On Track' | 'Delayed',
      }))
    : undefined;

  const mappedExceptions = summary?.recentExceptions?.length
    ? summary.recentExceptions.map((ex: any) => ({
        employee: ex.employeeName,
        avatarUrl: `https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop`,
        projectSite: ex.employeeCode,
        issue: `${ex.type} (${ex.minutes} min)`,
        time: new Date(ex.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: (ex.status === 'APPROVED' ? 'Approved' : ex.status === 'REJECTED' ? 'Review' : 'Pending') as
          | 'Approved'
          | 'Review'
          | 'Pending',
      }))
    : undefined;

  const mappedLeaves = summary?.pendingLeaves?.length
    ? summary.pendingLeaves.map((l: any) => ({
        employee: l.employeeName,
        type: l.leaveType,
        dates: `${new Date(l.startDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} - ${new Date(l.endDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`,
        days: l.days,
        status: 'Pending' as const,
      }))
    : undefined;

  return (
    <div className="space-y-4 pb-6">
      {/* Conditionally Render Dedicated Role Dashboard */}
      {isSupervisor ? (
        <SupervisorDashboard userName={firstName} siteName="Green Heights" />
      ) : isProjectManager ? (
        <ProjectManagerDashboard userName={firstName} />
      ) : isPayrollAdmin ? (
        <PayrollAdminDashboard userName={firstName} orgName={orgName} />
      ) : isHrAdmin ? (
        <HrAdminDashboard />
      ) : (
        <div className="space-y-4">
          {/* Real-Time Filter & Executive Control Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700">
                <Filter size={14} className="text-slate-500" />
                <span>Project:</span>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="bg-transparent border-none text-xs font-bold text-blue-600 focus:outline-hidden cursor-pointer"
                >
                  <option value="">All Projects (Enterprise Overview)</option>
                  {projects.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700">
                <Calendar size={14} className="text-slate-500" />
                <span>Date:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent border-none text-xs font-medium text-slate-800 focus:outline-hidden cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Telemetry Active
              </span>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isLoading || isFetching}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors shadow-2xs"
                title="Refresh Metrics"
              >
                <RefreshCw size={15} className={isFetching ? 'animate-spin text-blue-600' : ''} />
              </button>
            </div>
          </div>

          {/* 1. Hero Welcome Banner */}
          <DashboardHero
            orgName={orgName}
            userName={firstName}
            activeProjectsCount={summary?.activeProjectsCount ?? 12}
            sitesCount={summary?.activeSitesCount ?? 8}
            totalWorkforceCount={summary?.totalWorkforce ?? 1248}
          />

          {/* 2. Top KPI Metrics (6 Cards with Sparklines) */}
          <DashboardKpis
            totalWorkforce={summary?.totalWorkforce ?? 1248}
            presentToday={summary?.presentToday ?? 892}
            onLeave={summary?.onLeaveToday ?? 56}
            absentToday={summary?.absentToday ?? 102}
            activeProjects={summary?.activeProjectsCount ?? 12}
            monthlyPayroll={summary?.monthlyPayroll ?? '₹ 48.2L'}
          />

          {/* 3. Middle Analytics Row (3 Cards: Attendance Stacked Bars, Workforce Donut, Labour Cost) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <AttendanceChartCard attendanceTrend={summary?.attendanceTrend} />
            <WorkforceDonutCard slices={mappedSlices} />
            <LabourCostProgressCard
              monthlyCost={summary?.monthlyPayroll ?? '₹ 48.2L'}
              costs={mappedCosts}
            />
          </div>

          {/* 4. Operational Status Row (3 Cards: Projects Table, Exceptions Stream, Pending Leaves) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <ProjectStatusCard projects={mappedProjects} />
            <AttendanceExceptionsCard exceptions={mappedExceptions} />
            <PendingLeaveCard leaves={mappedLeaves} />
          </div>

          {/* 5. Bottom Activity & Actions Row (4 Cards: Quick Actions, Schedule, Expiring Docs, Safety Promo) */}
          <DashboardBottomRow />

          {/* 6. Page Bottom Footer */}
          <div className="flex items-center justify-between pt-4 text-xs text-slate-500 border-t border-slate-200/60 select-none">
            <div>© 2024 ConstructHRM. All rights reserved.</div>
            <div className="font-medium text-slate-600">Build People. Build Progress.</div>
          </div>
        </div>
      )}
    </div>
  );
}

