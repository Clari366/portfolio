import { Users, UserCheck, CalendarOff, AlertTriangle, Building2, IndianRupee, ArrowUp } from 'lucide-react';

interface DashboardKpisProps {
  totalWorkforce?: number;
  presentToday?: number;
  onLeave?: number;
  absentToday?: number;
  activeProjects?: number;
  monthlyPayroll?: string;
}

export function DashboardKpis({
  totalWorkforce = 1248,
  presentToday = 892,
  onLeave = 56,
  absentToday = 102,
  activeProjects = 12,
  monthlyPayroll = '₹ 48.2L',
}: DashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
      {/* 1. Total Workforce */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-blue-100 text-blue-600">
            <Users size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Total Workforce</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {totalWorkforce.toLocaleString()}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 12%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-blue-200 rounded-xs h-2" />
          <div className="w-full bg-blue-300 rounded-xs h-3" />
          <div className="w-full bg-blue-400 rounded-xs h-4" />
          <div className="w-full bg-blue-300 rounded-xs h-3.5" />
          <div className="w-full bg-blue-500 rounded-xs h-5" />
          <div className="w-full bg-blue-600 rounded-xs h-6" />
        </div>
      </div>

      {/* 2. Present Today */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-600">
            <UserCheck size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Present Today</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {presentToday.toLocaleString()}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="text-slate-600 font-medium">71.5% of workforce</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-emerald-300 rounded-xs h-3" />
          <div className="w-full bg-emerald-400 rounded-xs h-4" />
          <div className="w-full bg-emerald-400 rounded-xs h-4.5" />
          <div className="w-full bg-emerald-500 rounded-xs h-5" />
          <div className="w-full bg-emerald-600 rounded-xs h-6" />
          <div className="w-full bg-emerald-500 rounded-xs h-5.5" />
        </div>
      </div>

      {/* 3. On Leave */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-100 text-rose-500">
            <CalendarOff size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">On Leave</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {onLeave}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="text-slate-600 font-medium">4.5% of workforce</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-rose-300 rounded-xs h-2.5" />
          <div className="w-full bg-rose-400 rounded-xs h-3" />
          <div className="w-full bg-rose-500 rounded-xs h-4.5" />
          <div className="w-full bg-rose-400 rounded-xs h-3" />
          <div className="w-full bg-rose-600 rounded-xs h-5" />
          <div className="w-full bg-rose-400 rounded-xs h-3.5" />
        </div>
      </div>

      {/* 4. Absent Today */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-600">
            <AlertTriangle size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Absent Today</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {absentToday}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="text-slate-600 font-medium">8.2% of workforce</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-amber-300 rounded-xs h-2.5" />
          <div className="w-full bg-amber-300 rounded-xs h-3" />
          <div className="w-full bg-amber-400 rounded-xs h-4" />
          <div className="w-full bg-amber-500 rounded-xs h-5.5" />
          <div className="w-full bg-amber-500 rounded-xs h-5" />
          <div className="w-full bg-amber-600 rounded-xs h-6" />
        </div>
      </div>

      {/* 5. Active Projects */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-sky-100 text-sky-600">
            <Building2 size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Active Projects</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {activeProjects}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="text-blue-600 font-semibold">2 upcoming</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-sky-200 rounded-xs h-3" />
          <div className="w-full bg-sky-300 rounded-xs h-4" />
          <div className="w-full bg-sky-400 rounded-xs h-4.5" />
          <div className="w-full bg-sky-500 rounded-xs h-6" />
          <div className="w-full bg-sky-600 rounded-xs h-6" />
          <div className="w-full bg-sky-400 rounded-xs h-3.5" />
        </div>
      </div>

      {/* 6. Monthly Payroll */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-purple-100 text-purple-600">
            <IndianRupee size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Monthly Payroll</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {monthlyPayroll}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 6%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
        {/* Mini Sparkline Bar Chart */}
        <div className="flex items-end gap-1.5 h-6 mt-3 pt-1 border-t border-slate-100">
          <div className="w-full bg-purple-300 rounded-xs h-3" />
          <div className="w-full bg-purple-300 rounded-xs h-3.5" />
          <div className="w-full bg-purple-400 rounded-xs h-4.5" />
          <div className="w-full bg-purple-500 rounded-xs h-5" />
          <div className="w-full bg-purple-600 rounded-xs h-6" />
          <div className="w-full bg-purple-500 rounded-xs h-5.5" />
        </div>
      </div>
    </div>
  );
}
