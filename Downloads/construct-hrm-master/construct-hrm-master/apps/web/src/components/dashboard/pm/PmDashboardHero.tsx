import { Building2, MapPin, Users, Sun } from 'lucide-react';

interface PmDashboardHeroProps {
  userName?: string;
  totalProjects?: number;
  activeSites?: number;
  totalWorkers?: number;
}

export function PmDashboardHero({
  userName = 'Suresh',
  totalProjects = 8,
  activeSites = 12,
  totalWorkers = 842,
}: PmDashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[175px] flex items-center bg-slate-100">
      {/* Background Construction Site with Tower Cranes & Skeleton */}
      <div
        className="absolute inset-0 bg-cover bg-right"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=2070&auto=format&fit=crop')`,
        }}
      />
      {/* Light Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/40 sm:to-transparent" />

      {/* Content */}
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left Greeting & Summary Badges */}
        <div className="space-y-3 max-w-xl">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight flex items-center gap-2">
              <span>Good morning, {userName}!</span>
              <span className="text-2xl sm:text-3xl">👋</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              Project success is built by great people on site.
            </p>
          </div>

          {/* 3 Quick Pill Badges */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 border border-blue-200/60 text-blue-700 text-xs font-bold shadow-2xs">
              <Building2 size={13} className="text-blue-600" />
              <span>All Projects ({totalProjects})</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/90 border border-slate-200/80 text-slate-700 text-xs font-bold shadow-2xs">
              <MapPin size={13} className="text-slate-500" />
              <span>Active Sites ({activeSites})</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/90 border border-slate-200/80 text-slate-700 text-xs font-bold shadow-2xs">
              <Users size={13} className="text-slate-500" />
              <span>Total Workers ({totalWorkers})</span>
            </div>
          </div>
        </div>

        {/* Center/Right Artistic Script Badge ("Build Monitor Deliver") */}
        <div className="hidden xl:flex flex-col items-center justify-center bg-white/85 backdrop-blur-md px-6 py-3 rounded-2xl border border-slate-200/70 shadow-2xs">
          <span className="font-serif italic text-lg sm:text-xl font-black tracking-tight text-slate-900 leading-tight">
            Build Monitor Deliver
          </span>
          <svg viewBox="0 0 120 12" className="w-28 h-2.5 mt-0.5 text-orange-500">
            <path
              d="M 5 6 Q 60 12 115 4"
              stroke="currentColor"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Right Floating Period & Weather Card */}
        <div className="lg:max-w-xs w-full bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 text-slate-800 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>Tue, 10 Dec 2024</span>
            <div className="flex items-center gap-1 text-amber-500 font-black">
              <Sun size={15} className="fill-amber-500" />
              <span>28°C</span>
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            Chennai, India · High Activity Day
          </div>
        </div>
      </div>
    </div>
  );
}
