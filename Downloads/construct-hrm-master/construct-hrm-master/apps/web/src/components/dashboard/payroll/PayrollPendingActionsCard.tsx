import {
  Calendar,
  CreditCard,
  FileCheck,
  Building,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';

interface PendingActionItem {
  id: string;
  label: string;
  count: number;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBg: string;
  iconColor: string;
}

const PENDING_ACTIONS: PendingActionItem[] = [
  {
    id: 'incomplete-attendance',
    label: 'Employees with Incomplete Attendance',
    count: 12,
    icon: Calendar,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    id: 'salary-advance',
    label: 'Salary Advance Settlements',
    count: 8,
    icon: CreditCard,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    id: 'doc-verification',
    label: 'Document Verification Pending',
    count: 5,
    icon: FileCheck,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  {
    id: 'bank-errors',
    label: 'Bank Account Errors',
    count: 6,
    icon: Building,
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
  },
  {
    id: 'payroll-approvals',
    label: 'Payroll Approvals Pending',
    count: 4,
    icon: AlertTriangle,
    iconBg: 'bg-red-50',
    iconColor: 'text-red-600',
  },
];

export function PayrollPendingActionsCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-bold text-slate-900">Pending Actions</h2>
        <a
          href="#pending-actions"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View All</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* List */}
      <div className="space-y-2 mt-1">
        {PENDING_ACTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${item.iconBg} ${item.iconColor} shrink-0`}>
                  <Icon size={16} />
                </div>
                <span className="text-xs font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">
                  {item.label}
                </span>
              </div>
              <span className="text-xs font-bold text-rose-600 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/50 shrink-0">
                {item.count}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
