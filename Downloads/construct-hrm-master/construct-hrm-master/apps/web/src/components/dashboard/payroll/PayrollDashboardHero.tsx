import { Calendar, Clock } from 'lucide-react';

interface PayrollDashboardHeroProps {
  userName?: string;
  orgName?: string;
  payrollPeriod?: string;
}

export function PayrollDashboardHero({
  userName = 'Arun',
  orgName = 'ABC Constructions',
  payrollPeriod = 'Dec 2024',
}: PayrollDashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[175px] flex items-center bg-slate-100">
      {/* Background Construction Site with Tower Cranes */}
      <div
        className="absolute inset-0 bg-cover bg-right"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=2070&auto=format&fit=crop')`,
        }}
      />
      {/* Light Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/35 sm:to-transparent" />

      {/* Hero Content */}
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left Greeting */}
        <div className="space-y-1.5 max-w-xl">
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <span>Good morning, {userName}!</span>
            <span className="text-2xl sm:text-3xl">👋</span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
            Here's your payroll overview for {orgName}.
          </p>
        </div>

        {/* Center Tagline Card */}
        <div className="hidden md:block bg-white/85 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-slate-200/70 shadow-2xs text-center">
          <div className="text-xs font-bold text-slate-800 leading-tight">
            Accurate Payroll.
          </div>
          <div className="text-[11px] font-semibold text-slate-600 leading-tight mt-0.5">
            Happier Workforce. Stronger Projects.
          </div>
        </div>

        {/* Right Floating Period Card */}
        <div className="lg:max-w-xs w-full bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 text-slate-800 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Calendar size={14} className="text-blue-600" />
            <span>Tue, 10 Dec 2024</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Clock size={14} className="text-blue-600" />
            <span>Payroll Period: <strong className="text-slate-900">{payrollPeriod}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}
