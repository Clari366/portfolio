import { ArrowUpRight } from 'lucide-react';

interface ProjectRow {
  name: string;
  image: string;
  progress: number;
  progressColor?: string;
  workers: number;
  startDate: string;
  endDate: string;
  status: 'On Track' | 'At Risk' | 'Delayed';
}

const PROJECTS_DATA: ProjectRow[] = [
  {
    name: 'Green Heights',
    image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=120&h=120&fit=crop',
    progress: 72,
    progressColor: 'bg-emerald-500',
    workers: 120,
    startDate: '01 Sep 2024',
    endDate: '30 Apr 2025',
    status: 'On Track',
  },
  {
    name: 'City Mall',
    image: 'https://images.unsplash.com/photo-1555636222-cae831e670b3?w=120&h=120&fit=crop',
    progress: 48,
    progressColor: 'bg-blue-500',
    workers: 98,
    startDate: '15 Aug 2024',
    endDate: '30 Mar 2025',
    status: 'On Track',
  },
  {
    name: 'Riverside Villas',
    image: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=120&h=120&fit=crop',
    progress: 65,
    progressColor: 'bg-blue-500',
    workers: 85,
    startDate: '01 Aug 2024',
    endDate: '15 Feb 2025',
    status: 'At Risk',
  },
  {
    name: 'Warehouse',
    image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=120&h=120&fit=crop',
    progress: 30,
    progressColor: 'bg-blue-500',
    workers: 68,
    startDate: '12 Sep 2024',
    endDate: '30 May 2025',
    status: 'Delayed',
  },
  {
    name: 'Office Complex',
    image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=120&h=120&fit=crop',
    progress: 18,
    progressColor: 'bg-blue-500',
    workers: 45,
    startDate: '01 Oct 2024',
    endDate: '30 Jun 2025',
    status: 'On Track',
  },
];

export function PmProjectOverviewTable() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Project Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Progress, cost and workforce across all projects
          </p>
        </div>
        <a
          href="#projects"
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
              <th className="pb-2.5 font-semibold">Project Name</th>
              <th className="pb-2.5 font-semibold">Progress</th>
              <th className="pb-2.5 font-semibold">Workers</th>
              <th className="pb-2.5 font-semibold">Start Date</th>
              <th className="pb-2.5 font-semibold">End Date</th>
              <th className="pb-2.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {PROJECTS_DATA.map((p) => (
              <tr key={p.name} className="hover:bg-slate-50/70 transition-colors group">
                {/* Project Name + Thumbnail */}
                <td className="py-2.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <span className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {p.name}
                    </span>
                  </div>
                </td>

                {/* Progress Bar */}
                <td className="py-2.5">
                  <div className="flex items-center gap-2 min-w-[90px]">
                    <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`${p.progressColor || 'bg-blue-500'} h-full rounded-full`}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <span className="font-semibold text-slate-700 text-[11px]">{p.progress}%</span>
                  </div>
                </td>

                {/* Workers */}
                <td className="py-2.5 font-medium text-slate-700">{p.workers}</td>

                {/* Start Date */}
                <td className="py-2.5 text-slate-500">{p.startDate}</td>

                {/* End Date */}
                <td className="py-2.5 text-slate-500">{p.endDate}</td>

                {/* Status Badge */}
                <td className="py-2.5 text-right">
                  {p.status === 'On Track' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200/60">
                      On Track
                    </span>
                  )}
                  {p.status === 'At Risk' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-600 border border-amber-200/60">
                      At Risk
                    </span>
                  )}
                  {p.status === 'Delayed' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/60">
                      Delayed
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
