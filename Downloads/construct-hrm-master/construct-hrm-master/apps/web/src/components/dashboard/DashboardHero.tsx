import { Briefcase, MapPin, Users } from 'lucide-react';

interface DashboardHeroProps {
  activeProjectsCount?: number;
  sitesCount?: number;
  totalWorkforceCount?: number;
  orgName?: string;
  userName?: string;
}

export function DashboardHero({
  activeProjectsCount = 12,
  sitesCount = 8,
  totalWorkforceCount = 1248,
  orgName = 'ABC Constructions',
  userName = 'Rajesh',
}: DashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[200px] flex items-center bg-slate-100">
      {/* Background Construction Site Image with Cranes & Clear Sky */}
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=2070&auto=format&fit=crop')`,
        }}
      />
      {/* Soft Daytime Light Gradient Overlay to keep text perfectly legible while showing cranes */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/30 sm:to-transparent" />

      {/* Hero Content */}
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left Side: Greeting & Metric Pills */}
        <div className="space-y-2 max-w-2xl">
          <div className="text-blue-600 font-semibold text-xs tracking-wider uppercase">
            {orgName}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Good morning, {userName}!
          </h1>

          <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
            People on site. Projects on track. A stronger tomorrow.
          </p>

          {/* Quick Metrics Pills */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200/80 text-slate-800 text-xs font-semibold shadow-2xs">
              <Briefcase size={14} className="text-blue-600" />
              <span>{activeProjectsCount} Active Projects</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200/80 text-slate-800 text-xs font-semibold shadow-2xs">
              <MapPin size={14} className="text-cyan-600" />
              <span>{sitesCount} Sites</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200/80 text-slate-800 text-xs font-semibold shadow-2xs">
              <Users size={14} className="text-emerald-600" />
              <span>{totalWorkforceCount.toLocaleString()} Total Workforce</span>
            </div>
          </div>
        </div>

        {/* Right Side: Inspirational Quote Overlay Card */}
        <div className="lg:max-w-sm w-full bg-white/85 backdrop-blur-md border border-white/90 rounded-2xl p-5 text-slate-800 shadow-md space-y-2">
          <p className="text-sm sm:text-base font-semibold text-slate-800 leading-snug">
            “Great projects are built by great people.”
          </p>
          <div className="flex items-center gap-1.5 text-xs text-blue-600 font-semibold pt-1">
            <span className="hover:underline cursor-pointer">Let's build more.</span>
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
