import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import {
  ChevronLeft,
  ChevronRight,
  Building2,
  CalendarDays,
  User,
  Plus,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';

interface AttendanceCalendarProps {
  employees: any[];
  projects: any[];
  onOpenManualPunch?: (employeeId?: string, dateStr?: string) => void;
}

export function AttendanceCalendar({
  employees,
  projects,
  onOpenManualPunch,
}: AttendanceCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(() => new Date().toISOString().slice(0, 7)); // 'YYYY-MM'
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [drilldownDate, setDrilldownDate] = useState<string | null>(null);

  // Fetch calendar data for the selected month and filters
  const { data: calendarData, isLoading } = useQuery({
    queryKey: ['attendance-calendar', currentMonth, selectedEmployeeId, selectedProjectId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (currentMonth) params.append('month', currentMonth);
      if (selectedEmployeeId) params.append('employeeId', selectedEmployeeId);
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      return apiClient<any>(`/attendance/calendar?${params.toString()}`);
    },
  });

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [y, m] = currentMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    setCurrentMonth(prevDate.toISOString().slice(0, 7));
  };

  const handleNextMonth = () => {
    const [y, m] = currentMonth.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    setCurrentMonth(nextDate.toISOString().slice(0, 7));
  };

  const handleCurrentMonth = () => {
    setCurrentMonth(new Date().toISOString().slice(0, 7));
  };

  // Calendar day calculation
  const [year, month] = currentMonth.split('-').map(Number);
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const displayMonthName = `${monthNames[month - 1]} ${year}`;

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7; // 0 = Mon, 6 = Sun

  // Group attendances by date string 'YYYY-MM-DD'
  const attendancesByDate: Record<string, any[]> = {};
  if (calendarData?.attendances) {
    for (const att of calendarData.attendances) {
      const dStr = new Date(att.date).toISOString().split('T')[0];
      if (!attendancesByDate[dStr]) {
        attendancesByDate[dStr] = [];
      }
      attendancesByDate[dStr].push(att);
    }
  }

  // Group approved leaves by date
  const leavesByDate: Record<string, any[]> = {};
  if (calendarData?.leaves) {
    for (const leave of calendarData.leaves) {
      const start = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      for (let curr = new Date(start); curr <= end; curr.setDate(curr.getDate() + 1)) {
        const dStr = curr.toISOString().split('T')[0];
        if (!leavesByDate[dStr]) {
          leavesByDate[dStr] = [];
        }
        leavesByDate[dStr].push(leave);
      }
    }
  }

  // Group holidays by date
  const holidaysByDate: Record<string, any[]> = {};
  if (calendarData?.holidays) {
    for (const hol of calendarData.holidays) {
      const dStr = new Date(hol.date).toISOString().split('T')[0];
      if (!holidaysByDate[dStr]) {
        holidaysByDate[dStr] = [];
      }
      holidaysByDate[dStr].push(hol);
    }
  }

  const todayStr = new Date().toISOString().split('T')[0];

  // Records for drilldown modal
  const drilldownAttendances = drilldownDate ? attendancesByDate[drilldownDate] || [] : [];
  const drilldownLeaves = drilldownDate ? leavesByDate[drilldownDate] || [] : [];
  const drilldownHolidays = drilldownDate ? holidaysByDate[drilldownDate] || [] : [];

  return (
    <div className="space-y-4">
      {/* Calendar Controls & Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Month Navigation */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
            <button
              onClick={handlePrevMonth}
              title="Previous Month"
              className="p-1.5 hover:bg-white rounded-lg text-slate-700 transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="px-3 text-sm font-bold text-slate-900 min-w-[140px] text-center">
              {displayMonthName}
            </span>
            <button
              onClick={handleNextMonth}
              title="Next Month"
              className="p-1.5 hover:bg-white rounded-lg text-slate-700 transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={handleCurrentMonth}>
            Current Month
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Worker Filter */}
          <div className="flex items-center gap-1.5">
            <User size={14} className="text-slate-400" />
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
            >
              <option value="">All Workers (Aggregated View)</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'General'}
                </option>
              ))}
            </select>
          </div>

          {/* Project Filter */}
          <div className="flex items-center gap-1.5">
            <Building2 size={14} className="text-slate-400" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Monthly Statistics Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Muster Logs
          </span>
          <span className="text-xl font-bold text-slate-900 mt-1 block">
            {calendarData?.summary?.totalRecords ?? 0}
          </span>
          <span className="text-[10px] text-slate-400 font-medium">Logged shifts</span>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-emerald-500">
          <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider block">
            Full Day (8h+)
          </span>
          <span className="text-xl font-bold text-emerald-900 mt-1 block">
            {calendarData?.summary?.presentCount ?? 0}
          </span>
          <span className="text-[10px] text-emerald-600 font-medium">1.0 Day Wage Credited</span>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-amber-500">
          <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider block">
            Half Day (4-8h)
          </span>
          <span className="text-xl font-bold text-amber-900 mt-1 block">
            {calendarData?.summary?.halfDayCount ?? 0}
          </span>
          <span className="text-[10px] text-amber-600 font-medium">0.5 Day Wage Credited</span>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-purple-500">
          <span className="text-[11px] font-semibold text-purple-700 uppercase tracking-wider block">
            Overtime (&gt;8h)
          </span>
          <span className="text-xl font-bold text-purple-900 mt-1 block">
            {calendarData?.summary?.overtimeCount ?? 0}
          </span>
          <span className="text-[10px] text-purple-600 font-medium">Double Rate (2x)</span>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-blue-500">
          <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider block">
            Approved Leave
          </span>
          <span className="text-xl font-bold text-blue-900 mt-1 block">
            {calendarData?.summary?.onLeaveCount ?? 0}
          </span>
          <span className="text-[10px] text-blue-600 font-medium">Excused Paid/Unpaid</span>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-rose-500">
          <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider block">
            Absent (&lt;4h)
          </span>
          <span className="text-xl font-bold text-rose-900 mt-1 block">
            {calendarData?.summary?.absentCount ?? 0}
          </span>
          <span className="text-[10px] text-rose-600 font-medium">0.0 Day Wage</span>
        </div>

        <div className="bg-slate-900 text-white rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider block">
            Total Hours
          </span>
          <span className="text-xl font-bold text-white mt-1 block">
            {calendarData?.summary?.totalHoursWorked ?? 0}h
          </span>
          <span className="text-[10px] text-slate-400 font-medium">Cumulative muster</span>
        </div>
      </div>

      {/* Interactive 7-Column Calendar Grid */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Day Header Row */}
        <div className="grid grid-cols-7 bg-slate-50/90 border-b border-slate-200 text-center py-2.5 text-xs font-bold text-slate-600">
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div className="text-blue-600">Sat</div>
          <div className="text-rose-600">Sun</div>
        </div>

        {/* Days Grid */}
        {isLoading ? (
          <div className="p-8 grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 bg-slate-50/20">
            {/* Blank offset padding cells */}
            {Array.from({ length: firstDayWeekday }).map((_, idx) => (
              <div key={`blank-${idx}`} className="bg-slate-50/40 min-h-[105px] p-2" />
            ))}

            {/* Actual Month Days */}
            {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
              const dayNum = dayIdx + 1;
              const dateStr = `${currentMonth}-${String(dayNum).padStart(2, '0')}`;
              const isToday = dateStr === todayStr;
              const dayOfWeek = (firstDayWeekday + dayIdx) % 7;
              const isSunday = dayOfWeek === 6;

              const dayAttendances = attendancesByDate[dateStr] || [];
              const dayLeaves = leavesByDate[dateStr] || [];
              const dayHolidays = holidaysByDate[dateStr] || [];

              // Day summary counts
              const presentCount = dayAttendances.filter(
                (a) => a.status === 'PRESENT' || a.status === 'LATE'
              ).length;
              const halfDayCount = dayAttendances.filter((a) => a.status === 'HALF_DAY').length;
              const overtimeCount = dayAttendances.filter((a) => a.status === 'OVERTIME').length;
              const onLeaveCount = dayAttendances.filter((a) => a.status === 'ON_LEAVE').length + dayLeaves.length;
              const absentCount = dayAttendances.filter((a) => a.status === 'ABSENT').length;

              // Single worker data
              const singleWorkerAtt = selectedEmployeeId
                ? dayAttendances.find((a) => a.employeeId === selectedEmployeeId)
                : null;
              const singleWorkerLeave = selectedEmployeeId
                ? dayLeaves.find((l) => l.employeeId === selectedEmployeeId)
                : null;

              return (
                <div
                  key={dateStr}
                  onClick={() => setDrilldownDate(dateStr)}
                  className={`min-h-[115px] p-2 bg-white hover:bg-amber-50/30 transition-all cursor-pointer flex flex-col justify-between border-b border-r border-slate-100 relative group ${
                    isToday ? 'ring-2 ring-amber-500/80 ring-inset bg-amber-50/10' : ''
                  }`}
                >
                  {/* Date Header */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                          : isSunday
                          ? 'text-rose-600'
                          : 'text-slate-800'
                      }`}
                    >
                      {dayNum}
                    </span>

                    {/* Holiday badge if applicable */}
                    {dayHolidays.length > 0 && (
                      <span
                        title={dayHolidays[0].name}
                        className="text-[10px] bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded-md truncate max-w-[85px]"
                      >
                        {dayHolidays[0].name}
                      </span>
                    )}
                  </div>

                  {/* Cell Content Body */}
                  <div className="my-1.5 space-y-1">
                    {/* View: Specific Worker Selected */}
                    {selectedEmployeeId ? (
                      <div>
                        {singleWorkerAtt ? (
                          <div className="text-[11px] leading-tight space-y-0.5">
                            {singleWorkerAtt.status === 'PRESENT' && (
                              <div className="p-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <div className="font-bold flex items-center justify-between">
                                  <span>Full Day (8h)</span>
                                  <span>{(singleWorkerAtt.totalMinutes / 60).toFixed(1)}h</span>
                                </div>
                                {singleWorkerAtt.firstPunchIn && (
                                  <div className="text-[10px] text-emerald-600 truncate mt-0.5">
                                    {new Date(singleWorkerAtt.firstPunchIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    {singleWorkerAtt.lastPunchOut && ` - ${new Date(singleWorkerAtt.lastPunchOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                                  </div>
                                )}
                              </div>
                            )}

                            {singleWorkerAtt.status === 'HALF_DAY' && (
                              <div className="p-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                <div className="font-bold flex items-center justify-between">
                                  <span>Half Day (4h)</span>
                                  <span>{(singleWorkerAtt.totalMinutes / 60).toFixed(1)}h</span>
                                </div>
                              </div>
                            )}

                            {singleWorkerAtt.status === 'OVERTIME' && (
                              <div className="p-1 rounded-md bg-purple-50 text-purple-800 border border-purple-200">
                                <div className="font-bold flex items-center justify-between">
                                  <span>Overtime</span>
                                  <span>{(singleWorkerAtt.totalMinutes / 60).toFixed(1)}h</span>
                                </div>
                              </div>
                            )}

                            {singleWorkerAtt.status === 'ON_LEAVE' && (
                              <div className="p-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-bold">
                                On Leave (Approved)
                              </div>
                            )}

                            {singleWorkerAtt.status === 'ABSENT' && (
                              <div className="p-1 rounded-md bg-rose-50 text-rose-800 border border-rose-200 font-bold">
                                Absent (No 8h Punch)
                              </div>
                            )}
                          </div>
                        ) : singleWorkerLeave ? (
                          <div className="p-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold">
                            On Leave ({singleWorkerLeave.leaveType?.name || 'Excused'})
                          </div>
                        ) : isSunday ? (
                          <div className="text-[11px] text-slate-400 font-medium italic">Weekly Off</div>
                        ) : (
                          <div className="text-[10px] text-slate-400 italic">No attendance record</div>
                        )}
                      </div>
                    ) : (
                      /* View: All Workers Aggregated Chips */
                      <div className="space-y-1">
                        {dayAttendances.length === 0 && dayLeaves.length === 0 && !dayHolidays.length ? (
                          isSunday ? (
                            <span className="text-[10px] text-slate-400 font-medium italic block">Weekly Off</span>
                          ) : (
                            <span className="text-[10px] text-slate-300 block">-</span>
                          )
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {presentCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                {presentCount}P
                              </span>
                            )}
                            {halfDayCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                                {halfDayCount}HD
                              </span>
                            )}
                            {overtimeCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-800">
                                {overtimeCount}OT
                              </span>
                            )}
                            {onLeaveCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-800">
                                {onLeaveCount}L
                              </span>
                            )}
                            {absentCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800">
                                {absentCount}A
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Hover indicator */}
                  <div className="text-[10px] text-slate-400 font-medium text-right opacity-0 group-hover:opacity-100 transition-opacity">
                    View Details →
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Day Drilldown Modal */}
      <Modal
        isOpen={!!drilldownDate}
        onClose={() => setDrilldownDate(null)}
        title={`Site Muster Timeline: ${drilldownDate ? new Date(drilldownDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}`}
        description="Detailed session records, biometric punch logs, 8-hour shift calculation rules, and excused leaves."
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {/* Quick Action Bar inside Modal */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              Showing <span className="font-bold text-slate-900">{drilldownAttendances.length}</span> active worker muster records for this date.
            </div>
            {onOpenManualPunch && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() => {
                  const targetDate = drilldownDate || todayStr;
                  setDrilldownDate(null);
                  onOpenManualPunch(selectedEmployeeId || undefined, targetDate);
                }}
              >
                Record Manual Punch
              </Button>
            )}
          </div>

          {/* Holiday Alert if any */}
          {drilldownHolidays.length > 0 && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-900 text-xs font-semibold flex items-center gap-2">
              <CalendarDays size={16} className="text-purple-600 shrink-0" />
              <span>Official Holiday: {drilldownHolidays[0].name} ({drilldownHolidays[0].type || 'Gazetted'})</span>
            </div>
          )}

          {/* Approved Leaves for this date */}
          {drilldownLeaves.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Approved Leaves for this Day
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {drilldownLeaves.map((l: any) => (
                  <div
                    key={l.id}
                    className="p-2.5 rounded-xl border border-blue-200 bg-blue-50/60 text-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-blue-900 block">
                        {l.employee?.firstName} {l.employee?.lastName} ({l.employee?.code})
                      </span>
                      <span className="text-blue-700 text-[11px]">
                        {l.leaveType?.name} • {l.halfDay ? 'Half Day Leave' : 'Full Day Leave'}
                      </span>
                    </div>
                    <Badge variant="info">Excused Paid</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attendance Records Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">Worker / Trade</th>
                  <th className="py-2.5 px-3">Check In</th>
                  <th className="py-2.5 px-3">Check Out</th>
                  <th className="py-2.5 px-3">Net Worked</th>
                  <th className="py-2.5 px-3">8h Calculation</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {drilldownAttendances.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400 italic">
                      No check-in / check-out records on this date.
                    </td>
                  </tr>
                ) : (
                  drilldownAttendances.map((att: any) => {
                    const hoursWorked = (att.totalMinutes / 60).toFixed(1);
                    return (
                      <tr key={att.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">
                            {att.employee?.firstName} {att.employee?.lastName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {att.employee?.code} • {att.employee?.trade?.name || 'General Construction'}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 font-mono">
                          {att.firstPunchIn ? (
                            new Date(att.firstPunchIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 font-mono">
                          {att.lastPunchOut ? (
                            new Date(att.lastPunchOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          ) : (
                            <span className="text-slate-400 italic">In progress</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {hoursWorked}h ({att.totalMinutes}m)
                        </td>

                        <td className="py-2.5 px-3 text-[11px]">
                          {att.totalMinutes >= 480 ? (
                            <span className="text-emerald-700 font-semibold">
                              ✓ 8h Full Day (1.0 Wage)
                            </span>
                          ) : att.totalMinutes >= 240 ? (
                            <span className="text-amber-700 font-semibold">
                              ✓ 4h Half Day (0.5 Wage)
                            </span>
                          ) : (
                            <span className="text-rose-700 font-semibold">
                              ✗ &lt;4h (0.0 Wage / Absent)
                            </span>
                          )}
                          {att.totalMinutes > 480 && (
                            <div className="text-purple-700 font-bold text-[10px]">
                              +{Math.floor((att.totalMinutes - 480) / 60)}h {(att.totalMinutes - 480) % 60}m Overtime
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <Badge
                            variant={
                              att.status === 'PRESENT'
                                ? 'success'
                                : att.status === 'OVERTIME'
                                ? 'warning'
                                : att.status === 'HALF_DAY'
                                ? 'warning'
                                : att.status === 'ON_LEAVE'
                                ? 'info'
                                : 'danger'
                            }
                          >
                            {att.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setDrilldownDate(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
