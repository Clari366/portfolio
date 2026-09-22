interface EmploymentSlice {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

const defaultTypes: EmploymentSlice[] = [
  { name: 'Permanent', count: 420, percentage: 50, color: '#0ea5e9' }, // sky-500 / cyan
  { name: 'Contract', count: 334, percentage: 40, color: '#10b981' }, // emerald-500 / teal
  { name: 'Probation', count: 52, percentage: 6, color: '#f59e0b' }, // amber-500
  { name: 'Apprentice', count: 36, percentage: 4, color: '#64748b' }, // slate-500
];

export function HrEmploymentTypeCard() {
  const total = 842;

  // SVG Donut Calculations
  let cumulativePercentage = 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Employment Type</h3>
      </div>

      {/* Body: Donut + Breakdown */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pt-3">
        {/* SVG Donut */}
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 140 140">
            {defaultTypes.map((slice) => {
              const strokeDasharray = `${(slice.percentage * circumference) / 100} ${circumference}`;
              const strokeDashoffset = -((cumulativePercentage * circumference) / 100);
              cumulativePercentage += slice.percentage;

              return (
                <circle
                  key={slice.name}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth="20"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 hover:opacity-85"
                />
              );
            })}
          </svg>

          {/* Center Cutout Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-black text-slate-900 tracking-tight leading-none">
              {total}
            </span>
            <span className="text-[11px] font-semibold text-slate-400 mt-1">Total</span>
          </div>
        </div>

        {/* Breakdown List */}
        <div className="flex-1 w-full space-y-2.5">
          {defaultTypes.map((type) => (
            <div key={type.name} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: type.color }}
                />
                <span className="text-slate-700 font-medium truncate">{type.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-slate-900">{type.count}</span>
                <span className="text-slate-400 text-[11px]">({type.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
