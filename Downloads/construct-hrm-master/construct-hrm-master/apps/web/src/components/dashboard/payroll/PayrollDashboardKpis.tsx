import { Users, IndianRupee, PieChart, Calendar, FileText, AlertTriangle, ArrowUp } from 'lucide-react';

interface PayrollDashboardKpisProps {
  totalEmployees?: number;
  totalPayroll?: string;
  processedPct?: number;
  processedCount?: number;
  pendingCount?: number;
  statutoryDues?: string;
  exceptionsCount?: number;
}

export function PayrollDashboardKpis({
  totalEmployees = 842,
  totalPayroll = '₹ 48,24,650',
  processedPct = 76,
  processedCount = 642,
  pendingCount = 200,
  statutoryDues = '₹ 6,78,420',
  exceptionsCount = 18,
}: PayrollDashboardKpisProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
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

      {/* 2. Total Payroll (Dec) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <IndianRupee size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Total Payroll (Dec)</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {totalPayroll}
          </h3>
          <div className="flex items-center gap-1 mt-1 text-xs">
            <span className="inline-flex items-center text-emerald-600 font-bold">
              <ArrowUp size={13} className="mr-0.5" /> 8%
            </span>
            <span className="text-slate-400 text-[11px]">vs last month</span>
          </div>
        </div>
      </div>

      {/* 3. Processed */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-500">
            <PieChart size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Processed</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {processedPct}%
          </h3>
          <div className="mt-2 space-y-1">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${processedPct}%` }} />
            </div>
            <div className="text-[10.5px] text-slate-400 font-medium">
              {processedCount} / {totalEmployees} employees
            </div>
          </div>
        </div>
      </div>

      {/* 4. Pending */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <Calendar size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Pending</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {pendingCount}
          </h3>
          <div className="mt-2 space-y-1">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-amber-400 h-full rounded-full" style={{ width: '24%' }} />
            </div>
            <div className="text-[10.5px] text-slate-400 font-medium">
              To be processed
            </div>
          </div>
        </div>
      </div>

      {/* 5. Statutory Dues */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <FileText size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Statutory Dues</span>
          <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            {statutoryDues}
          </h3>
          <div className="mt-1 text-[11px] font-semibold text-slate-400">
            EPF | ESI | TDS
          </div>
        </div>
      </div>

      {/* 6. Exceptions (Red Alert Card) */}
      <div className="bg-white rounded-2xl p-4 border border-rose-200/80 shadow-2xs flex flex-col justify-between hover:shadow-xs transition-shadow bg-gradient-to-br from-white to-rose-50/20">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle size={20} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-xs font-semibold text-slate-500">Exceptions</span>
          <h3 className="text-2xl font-black text-rose-600 tracking-tight mt-0.5">
            {exceptionsCount}
          </h3>
          <div className="mt-1 text-[11px] font-bold text-rose-600">
            Require attention
          </div>
        </div>
      </div>
    </div>
  );
}
