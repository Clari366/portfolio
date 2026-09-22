import { Link } from 'react-router-dom';

interface LeaveRow {
  employee: string;
  type: string;
  dates: string;
  days: number;
  status: 'Pending';
}

const defaultLeaves: LeaveRow[] = [
  { employee: 'Amit Sharma', type: 'Casual Leave', dates: 'Dec 12', days: 1, status: 'Pending' },
  { employee: 'Priya Nair', type: 'Sick Leave', dates: 'Dec 10-12', days: 3, status: 'Pending' },
  { employee: 'Ramesh Kumar', type: 'Earned Leave', dates: 'Dec 15-20', days: 6, status: 'Pending' },
  { employee: 'Suresh Babu', type: 'Casual Leave', dates: 'Dec 11', days: 1, status: 'Pending' },
  { employee: 'Anita Patel', type: 'Maternity Leave', dates: 'Jan 5-Feb 5', days: 32, status: 'Pending' },
];

export function PendingLeaveCard({
  leaves: propLeaves,
}: {
  leaves?: LeaveRow[];
}) {
  const leaves = (propLeaves && propLeaves.length > 0) ? propLeaves : defaultLeaves;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Leave Requests (Pending)</h3>
        <Link to="/leave" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View All →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Employee</th>
              <th className="pb-2.5 font-semibold">Leave Type</th>
              <th className="pb-2.5 font-semibold">Dates</th>
              <th className="pb-2.5 font-semibold text-center">Days</th>
              <th className="pb-2.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leaves.map((l) => (
              <tr key={l.employee} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-semibold text-slate-900 truncate">
                  {l.employee}
                </td>
                <td className="py-2.5 text-slate-600 font-medium">
                  {l.type}
                </td>
                <td className="py-2.5 text-slate-600 font-mono text-[11px]">
                  {l.dates}
                </td>
                <td className="py-2.5 text-center font-bold text-slate-800">
                  {l.days}
                </td>
                <td className="py-2.5 text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200/60">
                    {l.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
