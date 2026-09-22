import { useState } from 'react';

interface ProjectCost {
  name: string;
  pct: number;
  color: string;
}

const PROJECT_COSTS: ProjectCost[] = [
  { name: 'Green Heights', pct: 32, color: '#2563EB' },
  { name: 'City Mall', pct: 18, color: '#14B8A6' },
  { name: 'Riverside Villas', pct: 15, color: '#6366F1' },
  { name: 'Warehouse', pct: 12, color: '#9333EA' },
  { name: 'Office Complex', pct: 10, color: '#F43F5E' },
  { name: 'Others', pct: 13, color: '#94A3B8' },
];

export function PayrollProjectCostDonutCard() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const radius = 54;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Title */}
      <div>
        <h2 className="text-base font-bold text-slate-900">Payroll Cost by Project</h2>
      </div>

      {/* Donut Chart and Legend */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-3">
        {/* SVG Donut */}
        <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
            {/* Background Ring */}
            <circle
              cx="70"
              cy="70"
              r={radius}
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
              fill="none"
            />
            {/* Segments */}
            {PROJECT_COSTS.map((item, index) => {
              const dashLength = (item.pct / 100) * circumference;
              const strokeDasharray = `${dashLength} ${circumference}`;
              const strokeDashoffset = -((cumulativePct / 100) * circumference);
              cumulativePct += item.pct;

              const isHovered = hoveredIdx === index;

              return (
                <circle
                  key={item.name}
                  cx="70"
                  cy="70"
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
            <span className="text-base font-black text-slate-900 tracking-tight">₹ 48.2L</span>
            <span className="text-[11px] font-semibold text-slate-400">Total</span>
          </div>
        </div>

        {/* Legend Right Side */}
        <div className="flex-1 w-full space-y-2">
          {PROJECT_COSTS.map((item, index) => {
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
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-slate-700 font-medium text-[11.5px]">{item.name}</span>
                </div>
                <span className="font-semibold text-slate-900 text-xs ml-2 shrink-0">{item.pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
