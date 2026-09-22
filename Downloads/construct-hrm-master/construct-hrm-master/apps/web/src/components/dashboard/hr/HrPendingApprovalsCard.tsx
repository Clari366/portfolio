import { Link } from 'react-router-dom';

interface ApprovalRow {
  type: string;
  name: string;
  requestDate: string;
  status: 'Pending';
}

const defaultApprovals: ApprovalRow[] = [
  { type: 'Leave', name: 'Manoj Singh', requestDate: '10 Dec 2024', status: 'Pending' },
  { type: 'Overtime', name: 'Kiran Rao', requestDate: '9 Dec 2024', status: 'Pending' },
  { type: 'Document', name: 'Ramesh Kumar', requestDate: '9 Dec 2024', status: 'Pending' },
  { type: 'Onboarding', name: 'Pooja Verma', requestDate: '8 Dec 2024', status: 'Pending' },
  { type: 'Leave', name: 'Suresh Babu', requestDate: '8 Dec 2024', status: 'Pending' },
];

export function HrPendingApprovalsCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Pending Approvals</h3>
        <Link to="/leave" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View all →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Type</th>
              <th className="pb-2.5 font-semibold">Name</th>
              <th className="pb-2.5 font-semibold text-center">Request Date</th>
              <th className="pb-2.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {defaultApprovals.map((row) => (
              <tr key={row.name + row.type} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-semibold text-slate-900">{row.type}</td>
                <td className="py-2.5 text-slate-700 font-medium truncate">{row.name}</td>
                <td className="py-2.5 text-center font-mono text-[11px] text-slate-500 whitespace-nowrap">
                  {row.requestDate}
                </td>
                <td className="py-2.5 text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200/60">
                    {row.status}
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
