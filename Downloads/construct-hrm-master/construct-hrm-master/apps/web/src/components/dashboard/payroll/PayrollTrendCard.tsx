import { useState } from 'react';

interface MonthData {
  month: string;
  basic: number; // in Lakhs
  allowances: number;
  deductions: number;
  netPay: number;
}

const MONTHS_DATA: MonthData[] = [
  { month: 'Jan', basic: 20, allowances: 8, deductions: 2.5, netPay: 25.5 },
  { month: 'Feb', basic: 22, allowances: 8.5, deductions: 2.8, netPay: 27.7 },
  { month: 'Mar', basic: 25, allowances: 9.5, deductions: 3.0, netPay: 31.5 },
  { month: 'Apr', basic: 26, allowances: 10, deductions: 3.2, netPay: 32.8 },
  { month: 'May', basic: 25.5, allowances: 11, deductions: 3.1, netPay: 33.4 },
  { month: 'Jun', basic: 24, allowances: 10.5, deductions: 3.0, netPay: 31.5 },
  { month: 'Jul', basic: 26, allowances: 11.5, deductions: 3.2, netPay: 34.3 },
  { month: 'Aug', basic: 28, allowances: 12, deductions: 3.5, netPay: 36.5 },
  { month: 'Sep', basic: 28.5, allowances: 12.5, deductions: 3.6, netPay: 37.4 },
  { month: 'Oct', basic: 30, allowances: 13, deductions: 3.8, netPay: 39.2 },
  { month: 'Nov', basic: 32, allowances: 14.5, deductions: 4.2, netPay: 42.3 },
  { month: 'Dec', basic: 30.5, allowances: 14, deductions: 4.0, netPay: 40.5 },
];

export function PayrollTrendCard() {
  const [selectedRange, setSelectedRange] = useState('Last 12 Months');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // SVG Chart Dimensions
  const svgWidth = 560;
  const svgHeight = 220;
  const paddingLeft = 45;
  const paddingRight = 20;
  const paddingTop = 25;
  const paddingBottom = 30;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const maxY = 80; // 0 to 80L
  const yTicks = [0, 20, 40, 60, 80];

  const colWidth = chartWidth / MONTHS_DATA.length;
  const barWidth = 18;

  // Scale functions
  const getY = (val: number) => paddingTop + chartHeight - (val / maxY) * chartHeight;
  const getX = (idx: number) => paddingLeft + idx * colWidth + colWidth / 2;

  // Net pay line points
  const points = MONTHS_DATA.map((d, i) => `${getX(i)},${getY(d.netPay)}`).join(' ');

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Payroll Trend</h2>
        </div>

        {/* Dropdown Filter */}
        <div className="relative">
          <select
            value={selectedRange}
            onChange={(e) => setSelectedRange(e.target.value)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors focus:outline-hidden cursor-pointer"
          >
            <option value="Last 12 Months">Last 12 Months</option>
            <option value="Last 6 Months">Last 6 Months</option>
            <option value="FY 2024-25">FY 2024-25</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-sky-400" />
          <span className="text-[11px] font-medium">Basic</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400" />
          <span className="text-[11px] font-medium">Allowances</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-400" />
          <span className="text-[11px] font-medium">Deductions</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-amber-500 relative flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-amber-500 absolute" />
          </span>
          <span className="text-[11px] font-medium">Net Pay</span>
        </div>
      </div>

      {/* Chart SVG */}
      <div className="relative mt-3 w-full overflow-x-auto">
        <div className="min-w-[480px]">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible">
            {/* Horizontal Grid lines & Y-axis labels */}
            {yTicks.map((val) => {
              const y = getY(val);
              return (
                <g key={val}>
                  <line
                    x1={paddingLeft}
                    y1={y}
                    x2={svgWidth - paddingRight}
                    y2={y}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                    strokeDasharray={val === 0 ? undefined : '2,2'}
                  />
                  <text
                    x={paddingLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="text-[10px] fill-slate-400 font-medium"
                  >
                    {val === 0 ? '0' : `${val}L`}
                  </text>
                </g>
              );
            })}

            {/* Y Axis Label */}
            <text
              transform={`rotate(-90 12 ${paddingTop + chartHeight / 2})`}
              x={12}
              y={paddingTop + chartHeight / 2}
              textAnchor="middle"
              className="text-[10px] fill-slate-400 font-semibold"
            >
              Amount (₹)
            </text>

            {/* Stacked Bars for each month */}
            {MONTHS_DATA.map((d, i) => {
              const x = getX(i) - barWidth / 2;
              
              // Basic Bar
              const basicHeight = (d.basic / maxY) * chartHeight;
              const basicY = getY(d.basic);

              // Allowances Bar (stacked on basic)
              const allowancesHeight = (d.allowances / maxY) * chartHeight;
              const allowancesY = getY(d.basic + d.allowances);

              // Deductions Bar (stacked on top of allowances)
              const deductionsHeight = (d.deductions / maxY) * chartHeight;
              const deductionsY = getY(d.basic + d.allowances + d.deductions);

              const isHovered = hoveredIdx === i;

              return (
                <g
                  key={d.month}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  opacity={hoveredIdx !== null && !isHovered ? 0.6 : 1}
                >
                  {/* Basic */}
                  <rect
                    x={x}
                    y={basicY}
                    width={barWidth}
                    height={basicHeight}
                    fill="#38BDF8"
                    rx="1"
                  />
                  {/* Allowances */}
                  <rect
                    x={x}
                    y={allowancesY}
                    width={barWidth}
                    height={allowancesHeight}
                    fill="#34D399"
                    rx="1"
                  />
                  {/* Deductions */}
                  <rect
                    x={x}
                    y={deductionsY}
                    width={barWidth}
                    height={deductionsHeight}
                    fill="#F87171"
                    rx="2"
                  />

                  {/* X Axis Month Label */}
                  <text
                    x={getX(i)}
                    y={svgHeight - 10}
                    textAnchor="middle"
                    className={`text-[11px] font-medium transition-colors ${
                      isHovered ? 'fill-blue-600 font-bold' : 'fill-slate-500'
                    }`}
                  >
                    {d.month}
                  </text>
                </g>
              );
            })}

            {/* Net Pay Line */}
            <polyline
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />

            {/* Net Pay Dots */}
            {MONTHS_DATA.map((d, i) => {
              const cx = getX(i);
              const cy = getY(d.netPay);
              const isHovered = hoveredIdx === i;

              return (
                <g key={`dot-${d.month}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 5 : 3.5}
                    fill="#F59E0B"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    className="cursor-pointer transition-all shadow-xs"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                  {/* Tooltip on hover */}
                  {isHovered && (
                    <g>
                      <rect
                        x={cx - 36}
                        y={cy - 28}
                        width="72"
                        height="20"
                        rx="4"
                        fill="#0F172A"
                        className="shadow-md"
                      />
                      <text
                        x={cx}
                        y={cy - 14}
                        textAnchor="middle"
                        className="text-[10px] fill-white font-bold"
                      >
                        ₹{d.netPay}L Net
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
