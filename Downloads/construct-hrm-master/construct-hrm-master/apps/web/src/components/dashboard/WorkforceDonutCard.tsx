import { Link } from 'react-router-dom';

interface ProjectSlice {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

const defaultSlices: ProjectSlice[] = [
  { name: 'Green Heights', count: 420, percentage: 33.7, color: '#10b981' }, // emerald-500
  { name: 'City Mall', count: 280, percentage: 22.4, color: '#0ea5e9' }, // sky-500
  { name: 'Riverside Villas', count: 190, percentage: 15.2, color: '#a855f7' }, // purple-500
  { name: 'Warehouse', count: 160, percentage: 12.8, color: '#f59e0b' }, // amber-500
  { name: 'Office Complex', count: 120, percentage: 9.6, color: '#64748b' }, // slate-500
  { name: 'Other Projects', count: 78, percentage: 6.3, color: '#cbd5e1' }, // slate-300
];

export function WorkforceDonutCard({
  slices: propSlices,
}: {
  slices?: ProjectSlice[];
}) {
  const slices = (propSlices && propSlices.length > 0) ? propSlices : defaultSlices;
  const total = slices.reduce((acc, s) => acc + s.count, 0);

  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  const slicesWithOffsets = slices.map((slice, index) => {
    const prevPercentage = slices.slice(0, index).reduce((sum, s) => sum + s.percentage, 0);
    return {
      ...slice,
      dashOffset: -((prevPercentage * circumference) / 100),
      dashArray: `${(slice.percentage * circumference) / 100} ${circumference}`,
    };
  });

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Workforce by Trade / Project</h3>
        <Link to="/projects" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View All →
        </Link>
      </div>

      {/* Body: Donut + Legend */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-3">
        {/* SVG Donut */}
        <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 140 140">
            {slicesWithOffsets.map((slice) => (
              <circle
                key={slice.name}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth="20"
                strokeDasharray={slice.dashArray}
                strokeDashoffset={slice.dashOffset}
                className="transition-all duration-500 hover:opacity-85"
              />
            ))}
          </svg>
          
          {/* Center Text Cutout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-black text-slate-900 tracking-tight leading-none">
              {total.toLocaleString()}
            </span>
            <span className="text-[11px] font-semibold text-slate-500 mt-1">Workers</span>
          </div>
        </div>

        {/* Project Breakdown List */}
        <div className="flex-1 w-full space-y-2">
          {slices.map((slice) => (
            <div key={slice.name} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-slate-700 font-medium truncate">{slice.name}</span>
              </div>
              <div className="flex items-center gap-2 pl-2 shrink-0">
                <span className="font-bold text-slate-900">{slice.count}</span>
                <span className="text-slate-400 text-[11px] font-medium">({slice.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
