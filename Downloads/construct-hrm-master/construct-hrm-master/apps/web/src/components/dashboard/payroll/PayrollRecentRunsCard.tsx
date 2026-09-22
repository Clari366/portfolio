import { ArrowUpRight } from 'lucide-react';

interface PayrollRun {
  period: string;
  employees: number;
  totalAmount: string;
  status: 'Processing' | 'Completed';
  processedOn: string;
}

const RECENT_RUNS: PayrollRun[] = [
  { period: 'Dec 2024', employees: 642, totalAmount: '₹ 48,24,650', status: 'Processing', processedOn: '-' },
  { period: 'Nov 2024', employees: 842, totalAmount: '₹ 52,10,340', status: 'Completed', processedOn: '02 Dec 2024' },
  { period: 'Oct 2024', employees: 815, totalAmount: '₹ 49,78,220', status: 'Completed', processedOn: '03 Nov 2024' },
  { period: 'Sep 2024', employees: 798, totalAmount: '₹ 47,62,880', status: 'Completed', processedOn: '02 Oct 2024' },
  { period: 'Aug 2024', employees: 780, totalAmount: '₹ 46,15,430', status: 'Completed', processedOn: '03 Sep 2024' },
];

export function PayrollRecentRunsCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Recent Payroll Runs</h2>
        <a
          href="#payroll-runs"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View All</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-semibold">Payroll Period</th>
              <th className="pb-2 font-semibold">Employees</th>
              <th className="pb-2 font-semibold">Total Amount</th>
              <th className="pb-2 font-semibold">Status</th>
              <th className="pb-2 font-semibold text-right">Processed On</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {RECENT_RUNS.map((run) => (
              <tr key={run.period} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-semibold text-slate-900">{run.period}</td>
                <td className="py-2.5 text-slate-600">{run.employees}</td>
                <td className="py-2.5 font-medium text-slate-900">{run.totalAmount}</td>
                <td className="py-2.5">
                  {run.status === 'Processing' ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-600 border border-amber-200/60">
                      Processing
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200/60">
                      Completed
                    </span>
                  )}
                </td>
                <td className="py-2.5 text-slate-500 text-right">{run.processedOn}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
