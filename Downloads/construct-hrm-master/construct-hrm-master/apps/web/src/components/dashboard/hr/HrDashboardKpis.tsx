import { Users, UserPlus, CalendarOff, ShieldCheck, FileCheck2, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';

interface HrDashboardKpisProps {
  totalEmployees?: number;
  onboardedMonth?: number;
  onLeaveToday?: number;
  attendanceRate?: string;
  pendingApprovals?: number;
}

export function HrDashboardKpis({
  totalEmployees = 842,
  onboardedMonth = 28,
  onLeaveToday = 56,
  attendanceRate = '91.8%',
  pendingApprovals = 18,
}: HrDashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {/* 1. Total Employees */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <Users size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Total Employees</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {totalEmployees.toLocaleString()}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 6%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
      </div>

      {/* 2. Onboarded This Month */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <UserPlus size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Onboarded This Month</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {onboardedMonth}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 27%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
      </div>

      {/* 3. On Leave Today */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-500">
            <CalendarOff size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">On Leave Today</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {onLeaveToday}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="text-slate-500 font-medium">6.6% of workforce</span>
          </div>
        </div>
      </div>

      {/* 4. Attendance Rate */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <ShieldCheck size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Attendance Rate</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {attendanceRate}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 2.3%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
      </div>

      {/* 5. Pending Approvals (High-emphasis Purple Card) */}
      <div className="bg-white rounded-2xl p-4 border border-purple-200/80 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow bg-gradient-to-br from-white to-purple-50/20">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
            <FileCheck2 size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Pending Approvals</span>
          <h3 className="text-2xl font-black text-rose-600 tracking-tight mt-0.5">
            {pendingApprovals}
          </h3>
          <div className="mt-1">
            <Link
              to="/leave"
              className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline inline-flex items-center"
            >
              <span>View all →</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
