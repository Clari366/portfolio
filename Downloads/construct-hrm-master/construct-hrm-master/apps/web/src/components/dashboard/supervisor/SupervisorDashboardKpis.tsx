import { Users, CheckCircle2, UserX, Clock, HardHat, ArrowUp, ArrowDown, ArrowRight } from 'lucide-react';

interface SupervisorDashboardKpisProps {
  totalWorkers?: { present: number; capacity: number; pct: number };
  presentToday?: number;
  absentToday?: number;
  onLeave?: number;
  contractWorkers?: { count: number; pct: number };
}

export function SupervisorDashboardKpis({
  totalWorkers = { present: 120, capacity: 150, pct: 80 },
  presentToday = 112,
  absentToday = 8,
  onLeave = 6,
  contractWorkers = { count: 76, pct: 63 },
}: SupervisorDashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {/* 1. Total Workers (On Site) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <Users size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Total Workers (On Site)</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {totalWorkers.present} / {totalWorkers.capacity}
          </h3>
          <div className="mt-2 space-y-1">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${totalWorkers.pct}%` }}
              />
            </div>
            <div className="flex justify-end text-[10.5px] font-bold text-slate-500">
              {totalWorkers.pct}%
            </div>
          </div>
        </div>
      </div>

      {/* 2. Present Today */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Present Today</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {presentToday}
          </h3>
          <div className="flex items-center gap-1 mt-2 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 5%
            </span>
            <span className="text-slate-400 text-[11px]">vs yesterday</span>
          </div>
        </div>
      </div>

      {/* 3. Absent Today */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
            <UserX size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Absent Today</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {absentToday}
          </h3>
          <div className="flex items-center gap-1 mt-2 text-xs">
            <span className="inline-flex items-center text-rose-500 font-bold">
              <ArrowDown size={13} className="mr-0.5" /> 2%
            </span>
            <span className="text-slate-400 text-[11px]">vs yesterday</span>
          </div>
        </div>
      </div>

      {/* 4. On Leave */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <Clock size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">On Leave</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {onLeave}
          </h3>
          <div className="mt-2">
            <a
              href="#leave-details"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
            >
              <span>View details</span>
              <ArrowRight size={12} />
            </a>
          </div>
        </div>
      </div>

      {/* 5. Contract Workers */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
            <HardHat size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Contract Workers</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {contractWorkers.count}
          </h3>
          <div className="mt-2 text-xs font-semibold text-slate-500">
            {contractWorkers.pct}% of total
          </div>
        </div>
      </div>
    </div>
  );
}
