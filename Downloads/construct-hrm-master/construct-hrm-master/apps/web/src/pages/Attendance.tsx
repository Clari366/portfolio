import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  Calendar,
  UserCheck,
  UserX,
  Clock,
  Search,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Plus,
  Building2,
  X,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { BOCWFormDModal } from '../components/compliance/BOCWFormDModal';
import { AttendanceCalendar } from '../components/attendance/AttendanceCalendar';

export function Attendance() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'DAILY' | 'CALENDAR'>('DAILY');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [isFormDOpen, setIsFormDOpen] = useState(false);

  // Manual Punch Modal State
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [punchEmployeeId, setPunchEmployeeId] = useState('');
  const [punchType, setPunchType] = useState<'IN' | 'OUT'>('IN');
  const [punchSiteId, setPunchSiteId] = useState('');
  const [punchTimeStr, setPunchTimeStr] = useState(new Date().toTimeString().slice(0, 5));
  const [punchRemarks, setPunchRemarks] = useState('Admin Office Manual Muster Entry');
  const [recordSuccessMsg, setRecordSuccessMsg] = useState<string | null>(null);

  // Load enrolled workers for manual recording
  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => apiClient<any[]>('/employees').catch(() => []),
  });

  // Load projects & sites
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => apiClient<any[]>('/projects').catch(() => []),
  });

  const allSites = projects.flatMap((p: any) =>
    (p.sites || []).map((s: any) => ({ ...s, projectName: p.name }))
  );

  const { data: attendanceList = [], isLoading } = useQuery({
    queryKey: ['attendance', selectedDate],
    queryFn: async () => apiClient<any[]>(`/attendance/daily?date=${selectedDate}`),
  });

  const manualPunchMutation = useMutation({
    mutationFn: async () => {
      if (!punchEmployeeId) throw new Error('Please select a worker first.');

      const punchDateTime = new Date(`${selectedDate}T${punchTimeStr || '08:00'}:00`);

      return apiClient(`/attendance/punch/${punchEmployeeId}`, {
        method: 'POST',
        body: JSON.stringify({
          punchType,
          punchTime: punchDateTime.toISOString(),
          siteId: punchSiteId || undefined,
          deviceInfo: `Admin Office Record (${punchRemarks})`,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      setRecordSuccessMsg('Worker punch recorded and updated on Daily Muster ✓');
      setTimeout(() => {
        setRecordSuccessMsg(null);
        setIsRecordModalOpen(false);
      }, 1100);
    },
  });

  const presentCount = attendanceList.filter(
    (a: any) => a.status === 'PRESENT' || a.status === 'LATE'
  ).length;
  const lateCount = attendanceList.filter((a: any) => a.status === 'LATE').length;
  const absentCount = attendanceList.filter((a: any) => a.status === 'ABSENT').length;
  const totalCount = attendanceList.length;
  const onTimePercentage = totalCount > 0 ? Math.round(((presentCount - lateCount) / totalCount) * 100) : 0;

  const filteredRecords = attendanceList.filter((record: any) => {
    const fullName = `${record.employee?.firstName || ''} ${record.employee?.lastName || ''}`.toLowerCase();
    const matchesSearch =
      fullName.includes(searchTerm.toLowerCase()) ||
      (record.employee?.code && record.employee.code.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || record.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const setDateToToday = () => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
  };

  const setDateToYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  return (
    <div className="space-y-6">
      {/* Header & View Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {viewMode === 'DAILY' ? 'Daily Site Muster' : 'Monthly Muster Calendar'}
            </h1>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('DAILY')}
                className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'DAILY'
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Clock size={13} />
                Daily List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('CALENDAR')}
                className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'CALENDAR'
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Calendar size={13} />
                Muster Calendar
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {viewMode === 'DAILY'
              ? 'Real-time biometric attendance timeline, geofence compliance, and work sessions.'
              : 'Interactive monthly 7-day calendar with 8-hour shift calculation rules and approved leave tracking.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              if (!punchEmployeeId && employees.length > 0) {
                setPunchEmployeeId(employees[0].id);
              }
              setIsRecordModalOpen(true);
            }}
            leftIcon={<Plus size={15} />}
          >
            Record Worker Punch
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFormDOpen(true)}
            leftIcon={<FileSpreadsheet size={15} className="text-emerald-600" />}
            className="border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-900 font-semibold"
          >
            Statutory Form D (BOCW)
          </Button>

          {viewMode === 'DAILY' && (
            <>
              <Button
                variant={selectedDate === new Date().toISOString().split('T')[0] ? 'primary' : 'outline'}
                size="sm"
                onClick={setDateToToday}
              >
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={setDateToYesterday}>
                Yesterday
              </Button>
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
                <Calendar size={15} className="text-slate-400" />
                <input
                  type="date"
                  className="outline-none text-xs font-semibold text-slate-700 bg-transparent"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {viewMode === 'CALENDAR' ? (
        <AttendanceCalendar
          employees={employees}
          projects={projects}
          onOpenManualPunch={(employeeId, dateStr) => {
            if (employeeId) setPunchEmployeeId(employeeId);
            if (dateStr) setSelectedDate(dateStr);
            setIsRecordModalOpen(true);
          }}
        />
      ) : (
        <>
          {/* KPI Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Present on Site</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <UserCheck size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 font-mono">{presentCount}</span>
            <span className="text-xs text-slate-500">workers</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
            <span className="font-semibold text-emerald-600">{onTimePercentage}%</span> on-time arrival
          </div>
        </Card>

        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Late Arrivals</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-600 font-mono">{lateCount}</span>
            <span className="text-xs text-slate-500">flagged</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Exceeded grace thresholds</div>
        </Card>

        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Unaccounted Absent</span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <UserX size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-rose-600 font-mono">{absentCount}</span>
            <span className="text-xs text-slate-500">unreported</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Requires supervisor check</div>
        </Card>

        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Recorded</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Calendar size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 font-mono">{totalCount}</span>
            <span className="text-xs text-slate-500">sessions</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono">{selectedDate}</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search worker by name or ID code..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-white transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-amber-500/40"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Attendance</option>
            <option value="PRESENT">Present</option>
            <option value="LATE">Late In</option>
            <option value="ABSENT">Absent</option>
          </select>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-white shadow-xs rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Worker
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  First Punch In
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Last Punch Out
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Logged Hours
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="w-36 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-20 h-5 rounded-full" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-16 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-16 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-20 h-4" /></td>
                    <td className="px-6 py-4 text-right"><Skeleton className="w-8 h-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState
                      icon={<Calendar size={28} />}
                      title="No Attendance Records Found"
                      description={`No biometric check-ins recorded for ${selectedDate}. Use the Punch Simulator or mobile supervisor muster.`}
                    />
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record: any) => {
                  const hours = (record.totalMinutes / 60).toFixed(1);
                  const progressPct = Math.min(100, Math.round(((record.totalMinutes || 0) / 480) * 100));

                  return (
                    <tr
                      key={record.id}
                      onClick={() => setSelectedRecord(record)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-slate-900 text-amber-400 font-bold flex items-center justify-center text-xs shrink-0">
                            {record.employee?.firstName?.[0] || 'W'}
                            {record.employee?.lastName?.[0] || ''}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {record.employee?.firstName} {record.employee?.lastName}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {record.employee?.code || 'EMP-UNKNOWN'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge
                          variant={
                            record.status === 'PRESENT'
                              ? 'success'
                              : record.status === 'LATE'
                              ? 'warning'
                              : record.status === 'ABSENT'
                              ? 'danger'
                              : 'neutral'
                          }
                          size="sm"
                          dot
                        >
                          {record.status}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap font-mono text-xs text-slate-700">
                        {record.firstPunchIn ? (
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            {new Date(record.firstPunchIn).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap font-mono text-xs text-slate-700">
                        {record.lastPunchOut ? (
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                            {new Date(record.lastPunchOut).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1 w-28">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="font-bold text-slate-800">{hours}h</span>
                            <span className="text-[10px] text-slate-400">/ 8h shift</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                progressPct >= 100
                                  ? 'bg-emerald-500'
                                  : progressPct >= 50
                                  ? 'bg-blue-500'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRecord(record);
                          }}
                        >
                          <Eye size={16} className="text-slate-500" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Attendance Detail Drawer */}
      <Drawer
        isOpen={!!selectedRecord}
        onClose={() => setSelectedRecord(null)}
        title="Muster Verification Detail"
        subtitle={
          selectedRecord
            ? `${selectedRecord.employee?.firstName} ${selectedRecord.employee?.lastName} (${selectedRecord.employee?.code})`
            : ''
        }
      >
        {selectedRecord && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Date</span>
                <p className="font-mono text-sm font-bold text-slate-900">
                  {new Date(selectedRecord.date).toLocaleDateString()}
                </p>
              </div>
              <Badge
                variant={
                  selectedRecord.status === 'PRESENT'
                    ? 'success'
                    : selectedRecord.status === 'LATE'
                    ? 'warning'
                    : 'danger'
                }
                dot
              >
                {selectedRecord.status}
              </Badge>
            </div>

            {/* Timing Timeline */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4">
              <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                Session Timeline
              </h4>

              <div className="relative pl-6 space-y-4 border-l-2 border-slate-200">
                <div className="relative">
                  <div className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white"></div>
                  <p className="text-xs font-bold text-slate-900">First In Punch</p>
                  <p className="text-xs font-mono text-slate-600">
                    {selectedRecord.firstPunchIn
                      ? new Date(selectedRecord.firstPunchIn).toLocaleTimeString()
                      : 'No punch recorded'}
                  </p>
                </div>

                <div className="relative">
                  <div className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-blue-500 border-2 border-white"></div>
                  <p className="text-xs font-bold text-slate-900">Last Out Punch</p>
                  <p className="text-xs font-mono text-slate-600">
                    {selectedRecord.lastPunchOut
                      ? new Date(selectedRecord.lastPunchOut).toLocaleTimeString()
                      : 'Active shift / Not punched out'}
                  </p>
                </div>
              </div>
            </div>

            {/* Verification Security */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
              <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                Anti-Spoof Verification
              </h4>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                Geofence validated against site GPS coordinates. Server evaluated without client-side clock drift.
              </p>
            </div>
          </div>
        )}
      </Drawer>

      {/* Statutory BOCW Form D Muster Roll Modal */}
      <BOCWFormDModal
        isOpen={isFormDOpen}
        onClose={() => setIsFormDOpen(false)}
      />

      {/* Record Worker Attendance Punch Modal (Admin Office Entry) */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Plus size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Record Worker Punch</h3>
                  <p className="text-xs text-slate-300">
                    Direct office entry to Daily Site Muster for {selectedDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                manualPunchMutation.mutate();
              }}
              className="p-6 space-y-4"
            >
              {recordSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>{recordSuccessMsg}</span>
                </div>
              )}

              {manualPunchMutation.isError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {(manualPunchMutation.error as any)?.message || 'Failed to record punch'}
                </div>
              )}

              {/* Target Worker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Worker *
                </label>
                <select
                  required
                  value={punchEmployeeId}
                  onChange={(e) => setPunchEmployeeId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                >
                  <option value="">-- Choose an enrolled worker --</option>
                  {employees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'General Construction'} [{emp.contractor?.name || 'Direct Payroll'}]
                    </option>
                  ))}
                </select>
              </div>

              {/* Event Type & Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Punch Direction *
                  </label>
                  <select
                    value={punchType}
                    onChange={(e) => setPunchType(e.target.value as 'IN' | 'OUT')}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  >
                    <option value="IN">Entry (Punch In)</option>
                    <option value="OUT">Exit (Punch Out)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Punch Time (HH:MM) *
                  </label>
                  <input
                    type="time"
                    required
                    value={punchTimeStr}
                    onChange={(e) => setPunchTimeStr(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </div>

              {/* Worksite */}
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Building2 size={13} className="text-amber-600" />
                  Deployment Worksite
                </label>
                <select
                  value={punchSiteId}
                  onChange={(e) => setPunchSiteId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                >
                  <option value="">-- Main Site Gate (Default) --</option>
                  {allSites.map((site: any) => (
                    <option key={site.id} value={site.id}>
                      {site.name} ({site.projectName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Entry Note / Remarks
                </label>
                <input
                  type="text"
                  placeholder="e.g. Verified by Gate Supervisor, On-site batching plant duty..."
                  value={punchRemarks}
                  onChange={(e) => setPunchRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsRecordModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={manualPunchMutation.isPending}
                  disabled={!punchEmployeeId || manualPunchMutation.isPending}
                  leftIcon={<ShieldCheck size={16} />}
                >
                  Record Attendance Punch
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
