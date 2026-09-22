import { ArrowUpRight } from 'lucide-react';

interface ApprovalItem {
  type: string;
  name: string;
  date: string;
}

const PENDING_APPROVALS: ApprovalItem[] = [
  { type: 'Leave Request', name: 'Muthu', date: '10 Dec 2024' },
  { type: 'Overtime', name: 'Raji', date: '10 Dec 2024' },
  { type: 'Attendance Correction', name: 'Karthik', date: '09 Dec 2024' },
  { type: 'Site Permission', name: 'Selvam', date: '09 Dec 2024' },
];

export function SupervisorPendingApprovalsCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Pending Approvals</h2>
        <a
          href="#approvals"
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
              <th className="pb-2 font-semibold">Type</th>
              <th className="pb-2 font-semibold">Name</th>
              <th className="pb-2 font-semibold">Date</th>
              <th className="pb-2 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {PENDING_APPROVALS.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-bold text-slate-900">{item.type}</td>
                <td className="py-2.5 text-slate-700 font-medium">{item.name}</td>
                <td className="py-2.5 text-slate-500 font-mono text-[11px]">{item.date}</td>
                <td className="py-2.5 text-right">
                  <button
                    type="button"
                    className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors cursor-pointer"
                  >
                    Approve
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
