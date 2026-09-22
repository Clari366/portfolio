import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface TradeSlice {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

const defaultTrades: TradeSlice[] = [
  { name: 'Mason', count: 220, percentage: 26, color: '#2563eb' }, // blue-600
  { name: 'Bar Bender', count: 140, percentage: 17, color: '#0d9488' }, // teal-600
  { name: 'Electrician', count: 120, percentage: 14, color: '#9333ea' }, // purple-600
  { name: 'Plumber', count: 90, percentage: 11, color: '#f59e0b' }, // amber-500
  { name: 'Helper', count: 180, percentage: 21, color: '#0ea5e9' }, // sky-500
  { name: 'Others', count: 92, percentage: 11, color: '#64748b' }, // slate-500
];

export function HrTradeDonutCard() {
  const [timeRange, setTimeRange] = useState('Last 12 Months');
  const total = 842;

  // SVG Donut Calculations
  let cumulativePercentage = 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Workforce by Trade</h3>
        <div className="relative">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer appearance-none pr-6"
          >
            <option value="Last 12 Months">Last 12 Months</option>
            <option value="Last 6 Months">Last 6 Months</option>
            <option value="This Year">This Year</option>
          </select>
          <ChevronDown size={12} className="text-slate-400 absolute right-2 top-2 pointer-events-none" />
        </div>
      </div>

      {/* Body: Donut + Trade List */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pt-3">
        {/* SVG Donut */}
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 140 140">
            {defaultTrades.map((slice) => {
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

        {/* Trade Breakdown List */}
        <div className="flex-1 w-full space-y-1.5">
          {defaultTrades.map((trade) => (
            <div key={trade.name} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: trade.color }}
                />
                <span className="text-slate-700 font-medium truncate">{trade.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-slate-900">{trade.count}</span>
                <span className="text-slate-400 text-[11px]">({trade.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
