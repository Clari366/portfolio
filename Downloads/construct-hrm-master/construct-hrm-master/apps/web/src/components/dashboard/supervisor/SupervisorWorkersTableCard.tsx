import { ArrowUpRight } from 'lucide-react';

interface WorkerRow {
  id: number;
  name: string;
  avatar: string;
  trade: string;
  contractor: string;
  checkIn: string;
  status: 'Present';
}

const SITE_WORKERS: WorkerRow[] = [
  {
    id: 1,
    name: 'Ramesh Kumar',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=faces',
    trade: 'Mason',
    contractor: 'Sri Labour Co.',
    checkIn: '08:12 AM',
    status: 'Present',
  },
  {
    id: 2,
    name: 'Anil Babu',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=faces',
    trade: 'Bar Bender',
    contractor: 'Sri Labour Co.',
    checkIn: '08:15 AM',
    status: 'Present',
  },
  {
    id: 3,
    name: 'Suresh',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=faces',
    trade: 'Electrician',
    contractor: 'Volt Tech',
    checkIn: '08:20 AM',
    status: 'Present',
  },
  {
    id: 4,
    name: 'Imran Khan',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=80&h=80&fit=crop&crop=faces',
    trade: 'Helper',
    contractor: 'Sri Labour Co.',
    checkIn: '08:25 AM',
    status: 'Present',
  },
  {
    id: 5,
    name: 'Velu',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=80&h=80&fit=crop&crop=faces',
    trade: 'Plumber',
    contractor: 'Build Force',
    checkIn: '08:28 AM',
    status: 'Present',
  },
];

export function SupervisorWorkersTableCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Workers on Site Today</h2>
        <a
          href="#workers"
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
              <th className="pb-2 font-semibold w-6">#</th>
              <th className="pb-2 font-semibold">Name</th>
              <th className="pb-2 font-semibold">Trade</th>
              <th className="pb-2 font-semibold">Contractor</th>
              <th className="pb-2 font-semibold">Check-in</th>
              <th className="pb-2 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {SITE_WORKERS.map((w) => (
              <tr key={w.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 text-slate-400 font-medium">{w.id}</td>
                <td className="py-2.5">
                  <div className="flex items-center gap-2">
                    <img
                      src={w.avatar}
                      alt={w.name}
                      className="w-6 h-6 rounded-full object-cover border border-slate-200"
                    />
                    <span className="font-bold text-slate-900">{w.name}</span>
                  </div>
                </td>
                <td className="py-2.5 text-slate-600">{w.trade}</td>
                <td className="py-2.5 text-slate-600">{w.contractor}</td>
                <td className="py-2.5 text-slate-500 font-mono text-[11px]">{w.checkIn}</td>
                <td className="py-2.5 text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200/60">
                    {w.status}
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
