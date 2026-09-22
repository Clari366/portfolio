import { Calendar, MapPin } from 'lucide-react';

interface HrDashboardHeroProps {
  userName?: string;
  orgName?: string;
}

export function HrDashboardHero({
  userName = 'Priya',
  orgName = 'ABC Constructions',
}: HrDashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[175px] flex items-center bg-slate-100">
      {/* Background Construction Workers on Scaffolding */}
      <div
        className="absolute inset-0 bg-cover bg-right"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=2070&auto=format&fit=crop')`,
        }}
      />
      {/* Light Gradient Overlay to keep text perfectly legible */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/40 sm:to-transparent" />

      {/* Hero Content */}
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left Greeting */}
        <div className="space-y-1.5 max-w-xl">
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <span>Good morning, {userName}!</span>
            <span className="text-2xl sm:text-3xl">👋</span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
            Here's your workforce overview for {orgName}.
          </p>
        </div>

        {/* Center Script Badge (Visible on medium+ screens) */}
        <div className="hidden md:block select-none rotate-[-4deg]">
          <div className="font-serif italic font-extrabold text-slate-800 text-lg leading-tight text-center drop-shadow-2xs">
            <span>People Build</span>
            <span className="block text-slate-900 font-black">Progress</span>
            <div className="w-16 h-1 bg-orange-400 rounded-full mx-auto mt-1" />
          </div>
        </div>

        {/* Right Floating Date & Sites Card */}
        <div className="lg:max-w-xs w-full bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 text-slate-800 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Calendar size={14} className="text-blue-600" />
            <span>Tue, 10 Dec 2024</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <MapPin size={14} className="text-blue-600" />
            <span>All Sites</span>
          </div>
          <div className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
            “Great teams build great structures.”
          </div>
        </div>
      </div>
    </div>
  );
}
