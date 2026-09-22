import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';

interface ProjectCost {
  name: string;
  amount: string;
  percentage: number;
  barColor: string;
}

const defaultCosts: ProjectCost[] = [
  { name: 'Green Heights', amount: '₹ 18.4L', percentage: 78, barColor: 'bg-blue-600' },
  { name: 'City Mall', amount: '₹ 11.2L', percentage: 56, barColor: 'bg-emerald-500' },
  { name: 'Riverside Villas', amount: '₹ 7.6L', percentage: 38, barColor: 'bg-purple-500' },
  { name: 'Warehouse', amount: '₹ 6.1L', percentage: 30, barColor: 'bg-amber-500' },
  { name: 'Office Complex', amount: '₹ 4.9L', percentage: 22, barColor: 'bg-slate-400' },
];

export function LabourCostProgressCard({
  monthlyCost = '₹ 48.2L',
  costs: propCosts,
}: {
  monthlyCost?: string;
  costs?: ProjectCost[];
}) {
  const costs = (propCosts && propCosts.length > 0) ? propCosts : defaultCosts;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Labour Cost (This Month)</h3>
        <Link to="/payroll" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View All →
        </Link>
      </div>

      {/* Main Stat */}
      <div className="pt-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-black text-slate-900 tracking-tight">{monthlyCost}</span>
          <span className="inline-flex items-center text-xs font-bold text-emerald-600">
            <ArrowUp size={13} className="mr-0.5" /> 6%
          </span>
          <span className="text-xs text-slate-400">vs last month</span>
        </div>
      </div>

      {/* Inline Progress Bars per Project */}
      <div className="space-y-3 pt-3">
        {costs.map((item) => (
          <div key={item.name} className="flex items-center gap-3 text-xs">
            {/* Project Name */}
            <span className="w-28 text-slate-600 font-medium truncate shrink-0">
              {item.name}
            </span>

            {/* Horizontal Bar */}
            <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full rounded-full ${item.barColor} transition-all duration-700`}
                style={{ width: `${item.percentage}%` }}
              />
            </div>

            {/* Amount */}
            <span className="w-16 text-right font-mono font-bold text-slate-900 shrink-0">
              {item.amount}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
