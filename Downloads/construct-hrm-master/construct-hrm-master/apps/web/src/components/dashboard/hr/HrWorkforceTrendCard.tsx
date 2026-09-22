interface MonthData {
  month: string;
  direct: number;
  contract: number;
}

const defaultMonths: MonthData[] = [
  { month: 'Jan', direct: 500, contract: 220 },
  { month: 'Feb', direct: 520, contract: 240 },
  { month: 'Mar', direct: 550, contract: 260 },
  { month: 'Apr', direct: 580, contract: 270 },
  { month: 'May', direct: 600, contract: 280 },
  { month: 'Jun', direct: 620, contract: 290 },
  { month: 'Jul', direct: 640, contract: 300 },
  { month: 'Aug', direct: 660, contract: 310 },
  { month: 'Sep', direct: 680, contract: 320 },
  { month: 'Oct', direct: 710, contract: 330 },
  { month: 'Nov', direct: 730, contract: 340 },
  { month: 'Dec', direct: 750, contract: 360 },
];

export function HrWorkforceTrendCard() {
  const maxScale = 1200;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Workforce Trend</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Total employees across all sites</p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            <span className="text-slate-600 text-[11px]">Direct Employees</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            <span className="text-slate-600 text-[11px]">Contract Workers</span>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-52 w-full flex pt-3">
        {/* Y-Axis */}
        <div className="flex flex-col justify-between text-[10px] font-mono text-slate-400 pr-2 select-none h-40">
          <span>1,200</span>
          <span>900</span>
          <span>600</span>
          <span>300</span>
          <span>0</span>
        </div>

        {/* Stacked Bars */}
        <div className="flex-1 flex flex-col justify-between">
          <div className="flex-1 flex items-end justify-between gap-1.5 px-2 border-b border-slate-100 relative h-40">
            {/* Grid Guidelines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
            </div>

            {defaultMonths.map((m) => {
              const directH = (m.direct / maxScale) * 140;
              const contractH = (m.contract / maxScale) * 140;

              return (
                <div key={m.month} className="relative z-10 flex-1 flex flex-col items-center group h-full justify-end">
                  {/* Tooltip */}
                  <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] py-1 px-2 rounded-lg pointer-events-none whitespace-nowrap shadow-lg z-20">
                    <div>{m.month}: {m.direct} direct + {m.contract} contract</div>
                  </div>

                  {/* Column */}
                  <div className="w-4 sm:w-5.5 rounded-t-sm flex flex-col-reverse overflow-hidden transition-all group-hover:brightness-95">
                    {/* Bottom: Direct */}
                    <div style={{ height: `${directH}px` }} className="bg-blue-600 w-full" />
                    {/* Top: Contract */}
                    <div style={{ height: `${contractH}px` }} className="bg-cyan-400 w-full" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-Axis */}
          <div className="flex justify-between items-center px-1 pt-2 text-[10.5px] font-semibold text-slate-500">
            {defaultMonths.map((m) => (
              <span key={m.month} className="flex-1 text-center">
                {m.month}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
