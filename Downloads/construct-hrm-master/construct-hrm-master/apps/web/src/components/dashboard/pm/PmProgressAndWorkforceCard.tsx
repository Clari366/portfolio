import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

interface ProgressStatus {
  name: string;
  count: number;
  pct: number;
  color: string;
}

const PROGRESS_STATUSES: ProgressStatus[] = [
  { name: 'On Track', count: 5, pct: 62, color: '#10B981' },
  { name: 'At Risk', count: 1, pct: 13, color: '#F59E0B' },
  { name: 'Delayed', count: 1, pct: 13, color: '#EF4444' },
  { name: 'Not Started', count: 1, pct: 12, color: '#94A3B8' },
];

interface SiteWorkforce {
  name: string;
  present: number;
  capacity: number;
  pct: number;
}

const SITE_WORKFORCE: SiteWorkforce[] = [
  { name: 'Green Heights', present: 120, capacity: 150, pct: 80 },
  { name: 'City Mall', present: 98, capacity: 120, pct: 82 },
  { name: 'Riverside Villas', present: 85, capacity: 100, pct: 85 },
  { name: 'Warehouse', present: 68, capacity: 90, pct: 76 },
  { name: 'Office Complex', present: 45, capacity: 60, pct: 75 },
];

export function PmProgressAndWorkforceCard() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const radius = 50;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-5">
      {/* ── UPPER: Project Progress Donut ── */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold text-slate-900">Project Progress</h2>
          <a
            href="#projects-progress"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
          >
            <span>View All</span>
            <ArrowUpRight size={13} />
          </a>
        </div>

        {/* Donut Chart and Legend */}
        <div className="flex items-center justify-between gap-4 mt-2">
          {/* SVG Donut */}
          <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 130 130">
              <circle
                cx="65"
                cy="65"
                r={radius}
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
                fill="none"
              />
              {PROGRESS_STATUSES.map((item, index) => {
                const dashLength = (item.pct / 100) * circumference;
                const strokeDasharray = `${dashLength} ${circumference}`;
                const strokeDashoffset = -((cumulativePct / 100) * circumference);
                cumulativePct += item.pct;

                const isHovered = hoveredIdx === index;

                return (
                  <circle
                    key={item.name}
                    cx="65"
                    cy="65"
                    r={radius}
                    stroke={item.color}
                    strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    fill="none"
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(index)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
            </svg>

            {/* Center Cutout Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-xl font-black text-slate-900 leading-none">8</span>
              <span className="text-[10px] font-semibold text-slate-400 mt-0.5">Projects</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex-1 space-y-1.5">
            {PROGRESS_STATUSES.map((item, index) => {
              const isHovered = hoveredIdx === index;
              return (
                <div
                  key={item.name}
                  className={`flex items-center justify-between text-xs py-0.5 px-1.5 rounded-md cursor-pointer transition-colors ${
                    isHovered ? 'bg-slate-50 font-bold' : 'text-slate-600'
                  }`}
                  onMouseEnter={() => setHoveredIdx(index)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-[11px] font-medium text-slate-700 truncate">{item.name}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-800 shrink-0">
                    {item.count} ({item.pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── LOWER: Site Wise Workforce Progress Bars ── */}
      <div className="pt-3 border-t border-slate-100">
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Site Wise Workforce</h3>
        <div className="space-y-2">
          {SITE_WORKFORCE.map((site) => (
            <div key={site.name} className="space-y-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-700 truncate">{site.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-500 font-mono text-[10.5px]">
                    {site.present}/{site.capacity}
                  </span>
                  <span className="font-bold text-slate-900 w-7 text-right">{site.pct}%</span>
                </div>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${site.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
