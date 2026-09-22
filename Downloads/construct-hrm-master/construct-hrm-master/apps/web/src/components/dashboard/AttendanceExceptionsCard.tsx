import { Link } from 'react-router-dom';

interface ExceptionRow {
  employee: string;
  avatarUrl: string;
  projectSite: string;
  issue: string;
  time: string;
  status: 'Pending' | 'Review' | 'Approved';
}

const defaultExceptions: ExceptionRow[] = [
  {
    employee: 'Manoj Singh',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop&crop=faces',
    projectSite: 'Green Heights',
    issue: 'Late (24 min)',
    time: '09:24 AM',
    status: 'Pending',
  },
  {
    employee: 'Kiran Rao',
    avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&h=100&fit=crop&crop=faces',
    projectSite: 'City Mall',
    issue: 'Missing Checkout',
    time: '-',
    status: 'Pending',
  },
  {
    employee: 'Vijay Kumar',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces',
    projectSite: 'Warehouse',
    issue: 'Location Mismatch',
    time: '08:58 AM',
    status: 'Review',
  },
  {
    employee: 'Salim Khan',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=faces',
    projectSite: 'Riverside Villas',
    issue: 'Face Verification Failed',
    time: '09:12 AM',
    status: 'Pending',
  },
  {
    employee: 'Deepa Nair',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces',
    projectSite: 'Green Heights',
    issue: 'Early Checkout',
    time: '04:12 PM',
    status: 'Approved',
  },
];

export function AttendanceExceptionsCard({
  exceptions: propExceptions,
}: {
  exceptions?: ExceptionRow[];
}) {
  const exceptions = (propExceptions && propExceptions.length > 0) ? propExceptions : defaultExceptions;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Attendance Exceptions</h3>
        <Link to="/exceptions" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View All →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Employee</th>
              <th className="pb-2.5 font-semibold">Project/Site</th>
              <th className="pb-2.5 font-semibold">Issue</th>
              <th className="pb-2.5 font-semibold text-center">Time</th>
              <th className="pb-2.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {exceptions.map((ex) => (
              <tr key={ex.employee} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 overflow-hidden shrink-0 border border-slate-200">
                      <img
                        src={ex.avatarUrl}
                        alt={ex.employee}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <span className="font-semibold text-slate-900 truncate">{ex.employee}</span>
                  </div>
                </td>
                <td className="py-2.5 text-slate-600 truncate">{ex.projectSite}</td>
                <td className="py-2.5">
                  <span
                    className={`font-semibold text-xs ${
                      ex.issue.includes('Late') || ex.issue.includes('Mismatch') || ex.issue.includes('Failed')
                        ? 'text-rose-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {ex.issue}
                  </span>
                </td>
                <td className="py-2.5 text-center font-mono text-slate-500">{ex.time}</td>
                <td className="py-2.5 text-right">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                      ex.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                        : ex.status === 'Review'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                        : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                    }`}
                  >
                    {ex.status}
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
