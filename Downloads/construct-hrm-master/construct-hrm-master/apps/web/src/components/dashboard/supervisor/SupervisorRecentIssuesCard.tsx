import {
  ArrowUpRight,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle2,
} from 'lucide-react';

interface SiteIssue {
  id: number;
  title: string;
  time: string;
  status: 'Open' | 'In Progress' | 'Closed';
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBg: string;
  iconColor: string;
}

const RECENT_ISSUES: SiteIssue[] = [
  {
    id: 1,
    title: 'Safety helmet not worn',
    time: 'Today, 10:30 AM',
    status: 'Open',
    icon: AlertTriangle,
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
  },
  {
    id: 2,
    title: 'Scaffolding repair needed',
    time: 'Today, 09:15 AM',
    status: 'In Progress',
    icon: AlertCircle,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    id: 3,
    title: 'Material delay (Bricks)',
    time: 'Yesterday, 04:20 PM',
    status: 'Open',
    icon: Info,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    id: 4,
    title: 'Resolved: Water supply',
    time: 'Yesterday, 11:10 AM',
    status: 'Closed',
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
];

export function SupervisorRecentIssuesCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Recent Issues</h2>
        <a
          href="#issues"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View All</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* List */}
      <div className="space-y-2.5 my-auto">
        {RECENT_ISSUES.map((issue) => {
          const Icon = issue.icon;
          return (
            <div
              key={issue.id}
              className="flex items-center justify-between p-1.5 rounded-xl hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`p-1.5 rounded-lg ${issue.iconBg} ${issue.iconColor} shrink-0`}>
                  <Icon size={15} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 truncate leading-tight">
                    {issue.title}
                  </div>
                  <div className="text-[10.5px] text-slate-400 font-medium leading-tight mt-0.5">
                    {issue.time}
                  </div>
                </div>
              </div>

              {/* Status Badge */}
              <div className="shrink-0 ml-2">
                {issue.status === 'Open' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200/60">
                    Open
                  </span>
                )}
                {issue.status === 'In Progress' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200/60">
                    In Progress
                  </span>
                )}
                {issue.status === 'Closed' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200/60">
                    Closed
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
