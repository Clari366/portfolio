import { useState } from 'react';

interface AttendanceDayData {
  date: string;
  dayLabel: string;
  present: number;
  absent: number;
  leave: number;
  onDuty: number;
}

const defaultDays: AttendanceDayData[] = [
  { date: '2024-12-04', dayLabel: '4 Dec', present: 820, absent: 110, leave: 45, onDuty: 73 },
  { date: '2024-12-05', dayLabel: '5 Dec', present: 860, absent: 95, leave: 40, onDuty: 65 },
  { date: '2024-12-06', dayLabel: '6 Dec', present: 840, absent: 105, leave: 50, onDuty: 80 },
  { date: '2024-12-07', dayLabel: '7 Dec', present: 890, absent: 90, leave: 48, onDuty: 85 },
  { date: '2024-12-08', dayLabel: '8 Dec', present: 910, absent: 85, leave: 55, onDuty: 90 },
  { date: '2024-12-09', dayLabel: '9 Dec', present: 880, absent: 100, leave: 52, onDuty: 78 },
  { date: '2024-12-10', dayLabel: '10 Dec', present: 892, absent: 102, leave: 56, onDuty: 88 },
];

export function AttendanceChartCard({
  attendanceTrend,
}: {
  attendanceTrend?: any[];
}) {
  const [selectedRange, setSelectedRange] = useState<'7d' | '30d' | 'month'>('7d');
  const days = (attendanceTrend && attendanceTrend.length > 0)
    ? attendanceTrend.map((d) => {
        const dateObj = d.date ? new Date(d.date) : new Date();
        const dayLabel =
          d.dayLabel ||
          dateObj.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
        return {
          date: d.date || '',
          dayLabel,
          present: Number(d.present) || 0,
          absent: Number(d.absent) || 0,
          leave: Number(d.leave) || 0,
          onDuty: Number(d.onDuty) || 0,
        };
      })
    : defaultDays;

  const maxScale = Math.max(
    10,
    ...days.map((d) => (d.present || 0) + (d.absent || 0) + (d.leave || 0) + (d.onDuty || 0)),
  );

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header with Title & Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Attendance Overview</h3>
        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSelectedRange('7d')}
            className={`px-3 py-1 rounded-lg transition-all ${
              selectedRange === '7d'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setSelectedRange('30d')}
            className={`px-3 py-1 rounded-lg transition-all ${
              selectedRange === '30d'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Last 30 Days
          </button>
          <button
            type="button"
            onClick={() => setSelectedRange('month')}
            className={`px-3 py-1 rounded-lg transition-all ${
              selectedRange === 'month'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            This Month
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 pt-3 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>Present</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span>Absent</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span>Leave</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>On Duty (Site)</span>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="h-52 w-full flex pt-2">
        {/* Y-Axis Labels */}
        <div className="flex flex-col justify-between text-[10px] font-mono text-slate-400 pr-2 select-none h-44">
          <span>{Math.round(maxScale)}</span>
          <span>{Math.round(maxScale * 0.75)}</span>
          <span>{Math.round(maxScale * 0.5)}</span>
          <span>{Math.round(maxScale * 0.25)}</span>
          <span>0</span>
        </div>

        {/* Stacked Bars Area */}
        <div className="flex-1 flex flex-col justify-between">
          <div className="flex-1 flex items-end justify-between gap-3 px-2 border-b border-slate-100 relative">
            {/* Grid horizontal guidelines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
            </div>

            {days.map((d) => {
              const presentH = (d.present / maxScale) * 100;
              const absentH = (d.absent / maxScale) * 100;
              const leaveH = (d.leave / maxScale) * 100;
              const onDutyH = (d.onDuty / maxScale) * 100;

              return (
                <div key={d.date} className="relative z-10 flex-1 flex flex-col items-center group h-full justify-end">
                  {/* Tooltip on hover */}
                  <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] py-1 px-2 rounded-lg pointer-events-none whitespace-nowrap shadow-lg z-20">
                    <div>{d.dayLabel}: {d.present} present, {d.absent} absent</div>
                  </div>

                  {/* Stacked Column */}
                  <div className="w-6 sm:w-8 rounded-t-sm flex flex-col-reverse overflow-hidden transition-all group-hover:brightness-95">
                    {/* Bottom: Present */}
                    <div style={{ height: `${presentH * 1.5}px` }} className="bg-emerald-500 w-full" />
                    {/* Middle: Absent */}
                    <div style={{ height: `${absentH * 1.5}px` }} className="bg-rose-400 w-full" />
                    {/* Upper: Leave */}
                    <div style={{ height: `${leaveH * 1.5}px` }} className="bg-blue-400 w-full" />
                    {/* Top: On Duty */}
                    <div style={{ height: `${onDutyH * 1.5}px` }} className="bg-amber-400 w-full" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-Axis Labels */}
          <div className="flex justify-between items-center px-2 pt-2 text-[10px] font-semibold text-slate-500">
            {days.map((d) => (
              <span key={d.date} className="flex-1 text-center">
                {d.dayLabel}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
