import { Link } from 'react-router-dom';
import {
  UserPlus,
  Upload,
  CalendarPlus,
  FileText,
  Megaphone,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

export function HrBottomRow() {
  const activities = [
    { time: '10:00 AM', title: 'Interview – Site Supervisor (Green Heights)', dotColor: 'bg-rose-500' },
    { time: '11:30 AM', title: 'Document Verification (5 candidates)', dotColor: 'bg-amber-500' },
    { time: '02:00 PM', title: 'Induction Training (New Joiners)', dotColor: 'bg-blue-600' },
    { time: '04:00 PM', title: 'Monthly HR Review Meeting', dotColor: 'bg-rose-400' },
  ];

  const quickActions = [
    { label: 'Add Employee', icon: UserPlus, to: '/employees', bg: 'bg-blue-50 text-blue-600 hover:bg-blue-100/80 border-blue-100' },
    { label: 'Bulk Import', icon: Upload, to: '/onboarding', bg: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100/80 border-emerald-100' },
    { label: 'Create Leave', icon: CalendarPlus, to: '/leave', bg: 'bg-rose-50 text-rose-500 hover:bg-rose-100/80 border-rose-100' },
    { label: 'Generate Report', icon: FileText, to: '/planning', bg: 'bg-orange-50 text-orange-600 hover:bg-orange-100/80 border-orange-100' },
    { label: 'Send Announcement', icon: Megaphone, to: '/notifications', bg: 'bg-cyan-50 text-cyan-600 hover:bg-cyan-100/80 border-cyan-100' },
    { label: 'View Approvals', icon: CheckCircle2, to: '/leave', bg: 'bg-purple-50 text-purple-600 hover:bg-purple-100/80 border-purple-100' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 1. Compliant Workforce Promo Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-row">
        {/* Left Half: Photo of Construction Worker */}
        <div
          className="w-4/12 bg-cover bg-center shrink-0 min-h-[160px]"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=800&auto=format&fit=crop')`,
          }}
        />

        {/* Right Half: Headline, Copy & Action Button */}
        <div className="w-8/12 p-5 flex flex-col justify-between bg-gradient-to-br from-white to-blue-50/30">
          <div>
            <h4 className="text-base font-black text-slate-900 leading-snug tracking-tight">
              Compliant Workforce.<br />
              Safer Sites. Stronger Projects.
            </h4>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Manage people, compliance and performance — all in one place.
            </p>
          </div>

          <div className="pt-3">
            <Link
              to="/compliance"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <span>Explore HR Features</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Upcoming Activities Timeline */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Upcoming Activities</h3>
          <Link to="/training" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
            View all →
          </Link>
        </div>

        <div className="relative pl-1 pt-3 space-y-3 flex-1">
          {/* Vertical Connecting Line */}
          <div className="absolute left-[3.6rem] top-4 bottom-4 w-px bg-slate-200" />

          {activities.map((act) => (
            <div key={act.time} className="flex items-center gap-3 relative z-10 text-xs">
              <span className="font-mono text-slate-400 w-14 shrink-0 font-medium text-[11px]">
                {act.time}
              </span>
              <span className={`w-2.5 h-2.5 rounded-full ${act.dotColor} shrink-0 ring-4 ring-white`} />
              <p className="font-semibold text-slate-800 truncate flex-1">{act.title}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Quick Actions Grid */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight pb-3 border-b border-slate-100">
          Quick Actions
        </h3>
        <div className="grid grid-cols-3 gap-2.5 pt-3 flex-1">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all duration-200 group ${action.bg}`}
            >
              <action.icon size={18} className="mb-1 transition-transform group-hover:scale-110" />
              <span className="text-[10.5px] font-semibold text-slate-800 leading-tight">
                {action.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
