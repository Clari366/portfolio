import { Link } from 'react-router-dom';

interface ProjectRow {
  name: string;
  progress: number;
  workforce: number;
  cost: string;
  status: 'On Track' | 'At Risk' | 'Delayed';
}

const defaultProjects: ProjectRow[] = [
  { name: 'Green Heights', progress: 72, workforce: 420, cost: '₹ 18.4L', status: 'On Track' },
  { name: 'City Mall', progress: 48, workforce: 280, cost: '₹ 11.2L', status: 'On Track' },
  { name: 'Riverside Villas', progress: 65, workforce: 190, cost: '₹ 7.6L', status: 'At Risk' },
  { name: 'Warehouse', progress: 30, workforce: 160, cost: '₹ 6.1L', status: 'On Track' },
  { name: 'Office Complex', progress: 18, workforce: 120, cost: '₹ 4.9L', status: 'Delayed' },
];

export function ProjectStatusCard({
  projects: propProjects,
}: {
  projects?: ProjectRow[];
}) {
  const projects = (propProjects && propProjects.length > 0) ? propProjects : defaultProjects;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Project Status</h3>
        <Link to="/projects" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View All →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Project</th>
              <th className="pb-2.5 font-semibold">Progress</th>
              <th className="pb-2.5 font-semibold text-center">Workforce</th>
              <th className="pb-2.5 font-semibold text-right">Labour Cost</th>
              <th className="pb-2.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((p) => (
              <tr key={p.name} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-semibold text-slate-900 max-w-[110px] truncate">
                  {p.name}
                </td>
                <td className="py-2.5 min-w-[100px]">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 w-7 text-right">
                      {p.progress}%
                    </span>
                  </div>
                </td>
                <td className="py-2.5 text-center font-medium text-slate-700">
                  {p.workforce}
                </td>
                <td className="py-2.5 text-right font-mono font-semibold text-slate-900">
                  {p.cost}
                </td>
                <td className="py-2.5 text-right">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                      p.status === 'On Track'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                        : p.status === 'At Risk'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                        : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                    }`}
                  >
                    {p.status}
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
