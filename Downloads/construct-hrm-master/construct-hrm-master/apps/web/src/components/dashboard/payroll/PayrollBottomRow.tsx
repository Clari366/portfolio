import {
  ArrowRight,
  ArrowUpRight,
  PlayCircle,
  Upload,
  Coins,
  FileText,
  FileCheck2,
  Settings,
} from 'lucide-react';

interface ScheduleItem {
  date: string;
  dotColor: string;
  title: string;
}

const SCHEDULE_ITEMS: ScheduleItem[] = [
  { date: '10 Dec 2024', dotColor: 'bg-blue-600', title: 'Finalize attendance import' },
  { date: '12 Dec 2024', dotColor: 'bg-blue-600', title: 'Payroll approval (Dec 2024)' },
  { date: '14 Dec 2024', dotColor: 'bg-teal-500', title: 'Process bank transfers' },
  { date: '15 Dec 2024', dotColor: 'bg-amber-500', title: 'Generate payslips' },
  { date: '20 Dec 2024', dotColor: 'bg-rose-500', title: 'File statutory returns (EPF/ESI)' },
];

export function PayrollBottomRow() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
      {/* 1. On-Time Payroll Promo Banner Card (col-span-12 md:col-span-4) */}
      <div className="md:col-span-4 relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[220px] flex flex-col justify-end p-6 bg-slate-900 text-white group">
        {/* Background Image: Construction Engineer with hardhat & safety vest */}
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=1200&auto=format&fit=crop')`,
          }}
        />
        {/* Dark Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-slate-900/30" />

        {/* Content */}
        <div className="relative z-10 space-y-3">
          <div>
            <h3 className="text-lg font-black text-white leading-tight tracking-tight">
              On-Time Payroll Builds Stronger Teams
            </h3>
            <p className="text-xs text-slate-300 font-medium mt-1">
              Accurate. Compliant. Hassle-Free.
            </p>
          </div>

          <div>
            <button
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-colors"
            >
              <span>Run Payroll</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Upcoming Schedule Card (col-span-12 md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Upcoming Schedule</h2>
          <a
            href="#schedule"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
          >
            <span>View All</span>
            <ArrowUpRight size={13} />
          </a>
        </div>

        <div className="space-y-3.5 my-auto">
          {SCHEDULE_ITEMS.map((item) => (
            <div key={item.title} className="flex items-center text-xs">
              <span className="font-semibold text-slate-700 w-24 shrink-0">{item.date}</span>
              <div className="flex items-center gap-2 truncate">
                <span className={`w-2 h-2 rounded-full shrink-0 ${item.dotColor}`} />
                <span className="text-slate-600 font-medium truncate">{item.title}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Quick Actions 3x2 Grid Card (col-span-12 md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
        </div>

        <div className="grid grid-cols-3 gap-2.5 my-auto">
          {/* Action 1: Run Payroll */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-purple-50 hover:bg-purple-100/80 border border-purple-100 text-purple-700 transition-all hover:scale-[1.02] text-center group"
          >
            <PlayCircle size={22} className="text-purple-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Run Payroll</span>
          </button>

          {/* Action 2: Import Attendance */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-100 text-emerald-700 transition-all hover:scale-[1.02] text-center group"
          >
            <Upload size={22} className="text-emerald-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Import Attendance</span>
          </button>

          {/* Action 3: Process Advances */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-100 text-amber-700 transition-all hover:scale-[1.02] text-center group"
          >
            <Coins size={22} className="text-amber-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Process Advances</span>
          </button>

          {/* Action 4: Generate Payslips */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-100 text-sky-700 transition-all hover:scale-[1.02] text-center group"
          >
            <FileText size={22} className="text-sky-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Generate Payslips</span>
          </button>

          {/* Action 5: Statutory Report */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-rose-50 hover:bg-rose-100/80 border border-rose-100 text-rose-700 transition-all hover:scale-[1.02] text-center group"
          >
            <FileCheck2 size={22} className="text-rose-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Statutory Report</span>
          </button>

          {/* Action 6: Payroll Settings */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-700 transition-all hover:scale-[1.02] text-center group"
          >
            <Settings size={22} className="text-slate-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Payroll Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
