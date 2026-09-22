import {
  ArrowUpRight,
  UserPlus,
  Users,
  FileEdit,
  AlertTriangle,
  BarChart3,
  Clock,
} from 'lucide-react';

interface SiteActivityItem {
  time: string;
  dotColor: string;
  title: string;
  project: string;
}

const SITE_ACTIVITIES: SiteActivityItem[] = [
  { time: '08:00 AM', dotColor: 'bg-blue-600', title: '120 workers checked in', project: 'Green Heights' },
  { time: '08:15 AM', dotColor: 'bg-emerald-500', title: 'Material delivery completed', project: 'City Mall' },
  { time: '10:30 AM', dotColor: 'bg-amber-500', title: 'Safety inspection done', project: 'Riverside Villas' },
  { time: '12:00 PM', dotColor: 'bg-blue-600', title: 'Concrete pour in progress', project: 'Warehouse' },
  { time: '02:45 PM', dotColor: 'bg-blue-600', title: '5 new workers onboarded', project: 'Office Complex' },
];

interface MilestoneItem {
  project: string;
  milestone: string;
  dueDate: string;
  status: 'On Track' | 'At Risk' | 'Delayed';
}

const MILESTONES: MilestoneItem[] = [
  { project: 'Green Heights', milestone: '2nd Floor Slab', dueDate: '15 Dec 2024', status: 'On Track' },
  { project: 'City Mall', milestone: 'Electrical Work', dueDate: '20 Dec 2024', status: 'On Track' },
  { project: 'Riverside Villas', milestone: 'Plumbing Completion', dueDate: '25 Dec 2024', status: 'At Risk' },
  { project: 'Warehouse', milestone: 'Structure Completion', dueDate: '10 Jan 2025', status: 'Delayed' },
  { project: 'Office Complex', milestone: 'Interior Work', dueDate: '20 Jan 2025', status: 'On Track' },
];

export function PmBottomRow() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
      {/* 1. Today's Site Activity (md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Today's Site Activity</h2>
          <a
            href="#site-activity"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
          >
            <span>View All</span>
            <ArrowUpRight size={13} />
          </a>
        </div>

        <div className="space-y-3.5 my-auto">
          {SITE_ACTIVITIES.map((act) => (
            <div key={act.time + act.title} className="flex items-center text-xs">
              <span className="font-semibold text-slate-500 w-18 shrink-0 text-[11px] font-mono">
                {act.time}
              </span>
              <div className="flex items-center gap-2 truncate">
                <span className={`w-2 h-2 rounded-full shrink-0 ${act.dotColor}`} />
                <span className="font-semibold text-slate-800 truncate">{act.title}</span>
                <span className="text-slate-400 text-[11px] shrink-0">· {act.project}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Upcoming Milestones (md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Upcoming Milestones</h2>
          <a
            href="#milestones"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
          >
            <span>View All</span>
            <ArrowUpRight size={13} />
          </a>
        </div>

        <div className="overflow-x-auto my-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100">
                <th className="pb-2 font-semibold">Project</th>
                <th className="pb-2 font-semibold">Milestone</th>
                <th className="pb-2 font-semibold">Due Date</th>
                <th className="pb-2 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MILESTONES.map((m) => (
                <tr key={m.project + m.milestone} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 font-bold text-slate-900">{m.project}</td>
                  <td className="py-2.5 text-slate-700 font-medium">{m.milestone}</td>
                  <td className="py-2.5 text-slate-500">{m.dueDate}</td>
                  <td className="py-2.5 text-right">
                    {m.status === 'On Track' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200/60">
                        On Track
                      </span>
                    )}
                    {m.status === 'At Risk' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-600 border border-amber-200/60">
                        At Risk
                      </span>
                    )}
                    {m.status === 'Delayed' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/60">
                        Delayed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Quick Actions 3x2 Grid (md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
        </div>

        <div className="grid grid-cols-3 gap-2.5 my-auto">
          {/* Action 1: Add Site Worker */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-100 text-sky-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <UserPlus size={22} className="text-sky-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Add Site Worker</span>
          </button>

          {/* Action 2: Allocate Workforce */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-100 text-emerald-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <Users size={22} className="text-emerald-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Allocate Workforce</span>
          </button>

          {/* Action 3: Log Site Update */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-100 text-amber-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <FileEdit size={22} className="text-amber-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Log Site Update</span>
          </button>

          {/* Action 4: Raise Issue */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-rose-50 hover:bg-rose-100/80 border border-rose-100 text-rose-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <AlertTriangle size={22} className="text-rose-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Raise Issue</span>
          </button>

          {/* Action 5: View Reports */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-purple-50 hover:bg-purple-100/80 border border-purple-100 text-purple-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <BarChart3 size={22} className="text-purple-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">View Reports</span>
          </button>

          {/* Action 6: Site Attendance */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <Clock size={22} className="text-slate-600 group-hover:scale-110 transition-transform mb-1.5" />
            <span className="text-[11px] font-bold leading-tight">Site Attendance</span>
          </button>
        </div>
      </div>
    </div>
  );
}
