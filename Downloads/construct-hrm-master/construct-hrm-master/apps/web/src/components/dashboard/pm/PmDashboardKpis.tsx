import {
  Building2,
  HardHat,
  Clock,
  IndianRupee,
  AlertTriangle,
  ArrowUp,
  ArrowRight,
} from 'lucide-react';

interface PmDashboardKpisProps {
  activeProjects?: number;
  totalWorkforce?: number;
  todayAttendance?: { present: number; total: number; pct: number };
  labourCost?: string;
  openIssues?: { count: number; critical: number };
}

export function PmDashboardKpis({
  activeProjects = 8,
  totalWorkforce = 642,
  todayAttendance = { present: 598, total: 642, pct: 93.1 },
  labourCost = '₹ 48.2L',
  openIssues = { count: 12, critical: 4 },
}: PmDashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {/* 1. Active Projects */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <Building2 size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Active Projects</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {activeProjects}
          </h3>
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1 text-xs">
              <span className="inline-flex items-center text-emerald-600 font-bold">
                <ArrowUp size={13} className="mr-0.5" /> 14%
              </span>
              <span className="text-slate-400 text-[11px]">vs last month</span>
            </div>
            {/* Mini bar sparkline */}
            <div className="flex items-end gap-1 h-5">
              {[40, 55, 35, 60, 75, 90].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-blue-400 rounded-xs"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Total Workforce (On Site) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <HardHat size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Total Workforce (On Site)</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {totalWorkforce.toLocaleString()}
          </h3>
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1 text-xs">
              <span className="inline-flex items-center text-emerald-600 font-bold">
                <ArrowUp size={13} className="mr-0.5" /> 8%
              </span>
              <span className="text-slate-400 text-[11px]">vs last month</span>
            </div>
            {/* Mini bar sparkline */}
            <div className="flex items-end gap-1 h-5">
              {[50, 45, 65, 70, 80, 95].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-emerald-400 rounded-xs"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Today's Attendance */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <Clock size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Today's Attendance</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {todayAttendance.present} / {todayAttendance.total}
          </h3>
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs font-black text-emerald-600">
              {todayAttendance.pct}%
            </span>
            {/* Mini bar sparkline */}
            <div className="flex items-end gap-1 h-5">
              {[70, 75, 80, 85, 90, 93].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-amber-400 rounded-xs"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Project Labour Cost (Dec) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
            <IndianRupee size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Project Labour Cost (Dec)</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {labourCost}
          </h3>
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1 text-xs">
              <span className="inline-flex items-center text-emerald-600 font-bold">
                <ArrowUp size={13} className="mr-0.5" /> 6%
              </span>
              <span className="text-slate-400 text-[11px]">vs last month</span>
            </div>
            {/* Mini bar sparkline */}
            <div className="flex items-end gap-1 h-5">
              {[45, 50, 60, 65, 75, 85].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-purple-400 rounded-xs"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Open Issues (Red Danger Card) */}
      <div className="bg-white rounded-2xl p-4 border border-rose-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow bg-gradient-to-br from-white to-rose-50/20">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Open Issues</span>
          <h3 className="text-2xl font-black text-rose-600 tracking-tight mt-0.5">
            {openIssues.count}
          </h3>
          <div className="flex items-center justify-between mt-2">
            <a
              href="#critical-issues"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 transition-colors"
            >
              <span>{openIssues.critical} Critical</span>
              <ArrowRight size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
