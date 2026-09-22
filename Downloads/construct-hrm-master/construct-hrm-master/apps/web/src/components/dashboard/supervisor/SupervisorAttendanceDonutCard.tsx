import { useState } from 'react';

interface AttendanceCategory {
  name: string;
  count: number;
  pct: number;
  color: string;
}

const ATTENDANCE_CATEGORIES: AttendanceCategory[] = [
  { name: 'Present', count: 112, pct: 88, color: '#10B981' },
  { name: 'Absent', count: 8, pct: 7, color: '#F43F5E' },
  { name: 'On Leave', count: 6, pct: 5, color: '#F59E0B' },
];

export function SupervisorAttendanceDonutCard() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const radius = 54;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Title */}
      <div>
        <h2 className="text-base font-bold text-slate-900">Today's Attendance</h2>
      </div>

      {/* Donut and Legend */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-3">
        {/* SVG Donut */}
        <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
            <circle
              cx="70"
              cy="70"
              r={radius}
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
              fill="none"
            />
            {ATTENDANCE_CATEGORIES.map((item, index) => {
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
            <span className="text-xl font-black text-slate-900">120</span>
            <span className="text-[10px] font-semibold text-slate-400">Total Workers</span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 w-full space-y-2.5">
          {ATTENDANCE_CATEGORIES.map((item, index) => {
            const isHovered = hoveredIdx === index;
            return (
              <div
                key={item.name}
                className={`flex items-center justify-between text-xs py-1 px-1.5 rounded-md cursor-pointer transition-colors ${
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
                <span className="font-semibold text-slate-900 text-xs ml-2 shrink-0">
                  {item.count} ({item.name === 'Present' ? '93%' : item.name === 'Absent' ? '7%' : '5%'})
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
