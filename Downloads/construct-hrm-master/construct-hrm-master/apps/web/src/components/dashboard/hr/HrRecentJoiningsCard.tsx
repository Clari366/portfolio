import { Link } from 'react-router-dom';

interface JoiningRow {
  name: string;
  avatarUrl: string;
  position: string;
  site: string;
  joiningDate: string;
}

const defaultJoinings: JoiningRow[] = [
  {
    name: 'Amit Kumar',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop&crop=faces',
    position: 'Electrician',
    site: 'Green Heights',
    joiningDate: '10 Dec 2024',
  },
  {
    name: 'Ramesh Yadav',
    avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&h=100&fit=crop&crop=faces',
    position: 'Mason',
    site: 'City Mall',
    joiningDate: '9 Dec 2024',
  },
  {
    name: 'Sita Devi',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces',
    position: 'Helper',
    site: 'Riverside Villas',
    joiningDate: '8 Dec 2024',
  },
  {
    name: 'Imran Khan',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces',
    position: 'Plumber',
    site: 'Warehouse',
    joiningDate: '8 Dec 2024',
  },
  {
    name: 'Sunita Patil',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
    position: 'Bar Bender',
    site: 'Green Heights',
    joiningDate: '7 Dec 2024',
  },
];

export function HrRecentJoiningsCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Joinings</h3>
        <Link to="/employees" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View all →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Name</th>
              <th className="pb-2.5 font-semibold">Position</th>
              <th className="pb-2.5 font-semibold">Site</th>
              <th className="pb-2.5 font-semibold text-right">Joining Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {defaultJoinings.map((row) => (
              <tr key={row.name} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 overflow-hidden shrink-0 border border-slate-200">
                      <img
                        src={row.avatarUrl}
                        alt={row.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <span className="font-semibold text-slate-900 truncate">{row.name}</span>
                  </div>
                </td>
                <td className="py-2.5 text-slate-600 truncate font-medium">{row.position}</td>
                <td className="py-2.5 text-slate-600 truncate">{row.site}</td>
                <td className="py-2.5 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                  {row.joiningDate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
