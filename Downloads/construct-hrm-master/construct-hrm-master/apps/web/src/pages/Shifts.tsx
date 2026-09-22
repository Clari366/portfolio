import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  Clock,
  Plus,
  Sun,
  Moon,
  CalendarDays,
  Timer,
  CheckCircle2,
  CalendarPlus,
  Users,
  HardHat,
  Sparkles,
  Info,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

// Industry-standard pre-configured construction shifts for instant selection
const STANDARD_SHIFT_PRESETS = [
  {
    name: 'General Site Day Shift (08:00 - 17:00)',
    shortName: 'Day Shift',
    startTime: '08:00',
    endTime: '17:00',
    gracePeriod: 15,
    lunchDuration: 60,
    type: 'DAY',
    description: 'Standard site operational daylight hours for masonry, RCC, and general labor.',
  },
  {
    name: 'Night Concrete Pouring Shift (20:00 - 05:00)',
    shortName: 'Night Pouring',
    startTime: '20:00',
    endTime: '05:00',
    gracePeriod: 15,
    lunchDuration: 45,
    type: 'NIGHT',
    description: 'Temperature-controlled nocturnal batching, slab pouring, and screeding.',
  },
  {
    name: 'Early Morning Staging Shift (06:00 - 14:30)',
    shortName: 'Early Staging',
    startTime: '06:00',
    endTime: '14:30',
    gracePeriod: 15,
    lunchDuration: 45,
    type: 'EARLY',
    description: 'Pre-traffic rebar unloading, earth moving, and staging operations.',
  },
  {
    name: 'Afternoon / Swing Shift (14:00 - 22:30)',
    shortName: 'Afternoon Swing',
    startTime: '14:00',
    endTime: '22:30',
    gracePeriod: 15,
    lunchDuration: 45,
    type: 'AFTERNOON',
    description: 'Second rotation for electrical ducting, plumbing, and interior MEP.',
  },
  {
    name: 'Heavy Crane & Rigging Shift (07:00 - 16:00)',
    shortName: 'Crane Operations',
    startTime: '07:00',
    endTime: '16:00',
    gracePeriod: 10,
    lunchDuration: 60,
    type: 'DAY',
    description: 'Tower crane lifting, precast slab erection, and plant operations.',
  },
  {
    name: 'Continuous Dewatering & Safety Shift (00:00 - 08:00)',
    shortName: 'Dewatering Night',
    startTime: '00:00',
    endTime: '08:00',
    gracePeriod: 10,
    lunchDuration: 30,
    type: 'NIGHT',
    description: 'Round-the-clock foundation dewatering and underground safety checks.',
  },
];

export function Shifts() {
  const queryClient = useQueryClient();

  // Modals state
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  // Success / Error alerts
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [templateSuccess, setTemplateSuccess] = useState<string | null>(null);

  // New Shift Template form state
  const [formData, setFormData] = useState({
    name: '',
    startTime: '08:00',
    endTime: '17:00',
    gracePeriod: 15,
    lunchDuration: 60,
  });
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number | null>(null);

  // Assign Shift form state
  const [assignData, setAssignData] = useState({
    shiftTemplateId: '',
    targetType: 'SPECIFIC' as 'SPECIFIC' | 'ALL_DIRECT' | 'ALL_CONTRACTOR',
    employeeId: '',
    date: '2026-09-21',
  });

  // Fetch active shift templates
  const { data: templates = [], isLoading: isLoadingTemplates } = useQuery({
    queryKey: ['shiftTemplates'],
    queryFn: async () => {
      return apiClient<any[]>('/shifts/templates');
    },
  });

  // Fetch real employees for roster assignment
  const { data: employees = [], isLoading: isLoadingEmployees } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => {
      return apiClient<any[]>('/employees');
    },
  });

  // Fetch scheduled rosters
  const { data: rosters = [], isLoading: isLoadingRosters } = useQuery({
    queryKey: ['rosters'],
    queryFn: async () => {
      return apiClient<any[]>('/shifts/rosters');
    },
  });

  // Calculate current week days (Mon-Sun) anchored to site date (21 Sep 2026)
  const weekDays = useMemo(() => {
    const anchorDate = new Date('2026-09-21T00:00:00');
    return Array.from({ length: 7 }).map((_, index) => {
      const d = new Date(anchorDate);
      d.setDate(anchorDate.getDate() + index);
      const isoDate = d.toLocaleDateString('en-CA'); // YYYY-MM-DD
      const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
      const dateFormatted = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      return {
        day: dayName,
        date: dateFormatted,
        fullDate: isoDate,
        isToday: isoDate === '2026-09-21',
      };
    });
  }, []);

  // Mutation: Create shift template
  const createTemplateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiClient<any>('/shifts/templates', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: (newTemplate) => {
      queryClient.invalidateQueries({ queryKey: ['shiftTemplates'] });
      setTemplateSuccess(`Shift template "${newTemplate.name}" created successfully!`);
      setTimeout(() => {
        setIsTemplateModalOpen(false);
        setTemplateSuccess(null);
        setFormData({
          name: '',
          startTime: '08:00',
          endTime: '17:00',
          gracePeriod: 15,
          lunchDuration: 60,
        });
        setSelectedPresetIndex(null);
      }, 700);
    },
  });

  // Mutation: Assign shift to roster
  const assignRosterMutation = useMutation({
    mutationFn: async (data: typeof assignData) => {
      let targetEmployeeIds: string[] = [];

      if (data.targetType === 'SPECIFIC') {
        if (!data.employeeId) throw new Error('Please select a worker to assign.');
        targetEmployeeIds = [data.employeeId];
      } else if (data.targetType === 'ALL_DIRECT') {
        targetEmployeeIds = employees
          .filter((e: any) => e.employmentType === 'DIRECT')
          .map((e: any) => e.id);
      } else if (data.targetType === 'ALL_CONTRACTOR') {
        targetEmployeeIds = employees
          .filter((e: any) => e.employmentType === 'CONTRACTOR')
          .map((e: any) => e.id);
      }

      if (targetEmployeeIds.length === 0) {
        throw new Error('No workers found matching the selected target.');
      }

      // Assign to each target worker
      const results = await Promise.all(
        targetEmployeeIds.map((empId) =>
          apiClient<any>('/shifts/rosters', {
            method: 'POST',
            body: JSON.stringify({
              shiftTemplateId: data.shiftTemplateId,
              employeeId: empId,
              date: data.date,
              status: 'SCHEDULED',
            }),
          })
        )
      );

      return results;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['rosters'] });
      setAssignSuccess(`Assigned shift successfully to ${res.length} worker(s) for ${assignData.date}!`);
      setTimeout(() => {
        setIsAssignModalOpen(false);
        setAssignSuccess(null);
        setAssignError(null);
      }, 800);
    },
    onError: (err: any) => {
      setAssignError(err?.message || 'Failed to assign shift. Please try again.');
    },
  });

  // Handler: When admin clicks an available shift preset during template creation
  const handleSelectPreset = (preset: typeof STANDARD_SHIFT_PRESETS[0], index: number) => {
    setSelectedPresetIndex(index);
    setFormData({
      name: preset.name,
      startTime: preset.startTime,
      endTime: preset.endTime,
      gracePeriod: preset.gracePeriod,
      lunchDuration: preset.lunchDuration,
    });
  };

  // Handler: Open Assign Modal with specific worker and date pre-selected
  const handleOpenAssignModal = (employeeId?: string, date?: string, shiftTemplateId?: string) => {
    setAssignData({
      shiftTemplateId: shiftTemplateId || (templates[0]?.id ?? ''),
      targetType: employeeId ? 'SPECIFIC' : 'SPECIFIC',
      employeeId: employeeId || (employees[0]?.id ?? ''),
      date: date || '2026-09-21',
    });
    setAssignError(null);
    setAssignSuccess(null);
    setIsAssignModalOpen(true);
  };

  const handleCreateTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTemplateMutation.mutate(formData);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignData.shiftTemplateId) {
      setAssignError('Please select one of the available shifts below.');
      return;
    }
    assignRosterMutation.mutate(assignData);
  };

  // Find currently selected shift template details in Assign modal
  const selectedTemplate = templates.find((t: any) => t.id === assignData.shiftTemplateId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Shifts & Rosters</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Configure site shift rules, grace thresholds, and weekly labor scheduling.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            leftIcon={<Plus size={16} />}
            onClick={() => {
              setIsTemplateModalOpen(true);
              setSelectedPresetIndex(null);
              setFormData({
                name: '',
                startTime: '08:00',
                endTime: '17:00',
                gracePeriod: 15,
                lunchDuration: 60,
              });
            }}
          >
            New Shift Template
          </Button>

          <Button
            variant="primary"
            leftIcon={<CalendarPlus size={16} />}
            onClick={() => handleOpenAssignModal()}
          >
            Assign Shift Schedule
          </Button>
        </div>
      </div>

      {/* Shift Templates Grid */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-amber-600" />
              <CardTitle>Available Site Shifts</CardTitle>
              <Badge variant="neutral" size="sm">
                {templates.length} Active Shifts
              </Badge>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              Click &quot;Assign Shift&quot; on any card to schedule workers immediately
            </p>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingTemplates ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <EmptyState
              icon={<Clock size={28} />}
              title="No Shift Templates Configured"
              description="Establish standard construction shifts (e.g. General Day Shift, Night Pouring Shift) with grace windows."
              actionLabel="Add Shift Template"
              onAction={() => setIsTemplateModalOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((tpl: any) => {
                const isNight = tpl.name.toLowerCase().includes('night') || parseInt(tpl.startTime.split(':')[0]) >= 19;
                return (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white hover:border-amber-400 hover:shadow-xs transition-all space-y-3 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isNight
                              ? 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                              : 'bg-amber-50 text-amber-600 border border-amber-100'
                          }`}
                        >
                          {isNight ? <Moon size={17} /> : <Sun size={17} />}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                            {tpl.name}
                          </h4>
                          <span className="text-[11px] text-slate-500">
                            {isNight ? 'Nocturnal Shift' : 'Daytime Shift'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between font-mono text-xs">
                      <div className="flex items-center gap-1.5 text-slate-800 font-semibold">
                        <Clock size={13} className="text-slate-400" />
                        <span>
                          {tpl.startTime} — {tpl.endTime}
                        </span>
                      </div>
                      <span className="text-[11px] text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md font-sans font-medium flex items-center gap-1">
                        <Timer size={11} /> {tpl.gracePeriod}m grace
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        Lunch: {tpl.lunchDuration || 45} mins
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<CalendarPlus size={13} className="text-amber-600" />}
                        className="text-xs font-semibold text-amber-600 hover:bg-amber-50"
                        onClick={() => handleOpenAssignModal(undefined, undefined, tpl.id)}
                      >
                        Assign Shift
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weekly Roster Grid Matrix connected to real workforce & rosters */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays size={18} className="text-blue-600" />
              <div>
                <CardTitle>Weekly Workforce Roster Matrix</CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Scheduled shifts for current site week. Click any cell to assign or change shift.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="info" size="sm">
                Week: 21 Sep — 27 Sep 2026
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead>
                <tr className="bg-slate-50/80">
                  <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider min-w-[200px]">
                    Worker
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider min-w-[120px]">
                    Trade
                  </th>
                  {weekDays.map((d) => (
                    <th
                      key={d.fullDate}
                      className={`px-3 py-2.5 text-center text-xs font-bold uppercase tracking-wider min-w-[110px] ${
                        d.isToday ? 'bg-amber-50/70 border-x border-amber-200/80' : ''
                      }`}
                    >
                      <div className={d.isToday ? 'text-amber-700' : 'text-slate-700'}>
                        {d.day} {d.isToday && '• Today'}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono normal-case">{d.date}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoadingEmployees || isLoadingRosters ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3">
                        <Skeleton className="h-4 w-32" />
                      </td>
                      <td className="px-3 py-3">
                        <Skeleton className="h-4 w-20" />
                      </td>
                      {weekDays.map((d) => (
                        <td key={d.fullDate} className="px-2 py-3 text-center">
                          <Skeleton className="h-6 w-16 mx-auto rounded" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8">
                      <EmptyState
                        icon={<Users size={28} />}
                        title="No Workers Found"
                        description="Onboard construction workers to start scheduling weekly site shifts."
                      />
                    </td>
                  </tr>
                ) : (
                  employees.map((emp: any) => (
                    <tr key={emp.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-900 text-amber-400 font-bold flex items-center justify-center text-xs shrink-0">
                            {emp.firstName?.[0] || 'W'}{emp.lastName?.[0] || ''}
                          </div>
                          <div>
                            <div className="font-bold text-xs text-slate-900">
                              {emp.firstName} {emp.lastName}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {emp.code || 'EMP-DIR'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="text-xs text-slate-700 font-medium flex items-center gap-1">
                          <HardHat size={12} className="text-amber-600 shrink-0" />
                          <span className="truncate max-w-[110px]">
                            {emp.trade?.name || 'General Construction'}
                          </span>
                        </div>
                      </td>

                      {weekDays.map((d) => {
                        // Look up scheduled roster for this employee and date
                        const matchingRoster = rosters.find((r: any) => {
                          const rDate = new Date(r.date).toLocaleDateString('en-CA');
                          return r.employeeId === emp.id && rDate === d.fullDate;
                        });

                        const shift = matchingRoster?.shiftTemplate;
                        const isNight = shift?.name?.toLowerCase().includes('night');

                        return (
                          <td
                            key={d.fullDate}
                            className={`px-2 py-2 text-center whitespace-nowrap ${
                              d.isToday ? 'bg-amber-50/30 border-x border-amber-100' : ''
                            }`}
                          >
                            {shift ? (
                              <button
                                type="button"
                                title={`Scheduled: ${shift.name} (${shift.startTime}-${shift.endTime}). Click to change.`}
                                onClick={() => handleOpenAssignModal(emp.id, d.fullDate, shift.id)}
                                className={`inline-flex flex-col items-center justify-center px-2 py-1 rounded-md border text-[11px] font-semibold transition-all hover:scale-105 cursor-pointer ${
                                  isNight
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                <span className="flex items-center gap-1">
                                  {isNight ? <Moon size={11} /> : <Sun size={11} />}
                                  {isNight ? 'Night' : 'Day'}
                                </span>
                                <span className="text-[9px] font-mono text-slate-500 font-normal">
                                  {shift.startTime}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Click to assign a shift"
                                onClick={() => handleOpenAssignModal(emp.id, d.fullDate)}
                                className="inline-block text-[10px] text-slate-400 hover:text-amber-700 hover:bg-amber-50 hover:border-amber-300 border border-transparent px-2 py-1 rounded-md transition-all cursor-pointer"
                              >
                                + Assign
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ASSIGN SHIFT MODAL: Automatically Intimates All Available Shifts */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => {
          if (!assignRosterMutation.isPending) {
            setIsAssignModalOpen(false);
            setAssignError(null);
            setAssignSuccess(null);
          }
        }}
        title="Schedule Site Shift"
        description="Choose from the available shifts below to schedule workers or crews."
        maxWidth="xl"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {assignError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-500" />
              <span>{assignError}</span>
            </div>
          )}

          {assignSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              <span>{assignSuccess}</span>
            </div>
          )}

          {/* STEP 1: AUTOMATICALLY SHOW ALL AVAILABLE SHIFTS */}
          <div className="p-4 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Clock size={15} className="text-amber-600" />
                <span>Available Shifts (Select One)</span>
              </div>
              <Badge variant="warning" size="sm">
                {templates.length} Shifts Configured
              </Badge>
            </div>

            <p className="text-xs text-slate-500">
              The following site shifts are available. Click on any shift card to select it automatically:
            </p>

            {templates.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                No shifts are currently configured. Please create a shift template first.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {templates.map((tpl: any) => {
                  const isSelected = assignData.shiftTemplateId === tpl.id;
                  const isNight = tpl.name.toLowerCase().includes('night');

                  return (
                    <div
                      key={tpl.id}
                      onClick={() => setAssignData({ ...assignData, shiftTemplateId: tpl.id })}
                      className={`p-3 rounded-xl border transition-all cursor-pointer relative ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50/80 shadow-xs ring-2 ring-amber-500/30'
                          : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isNight
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {isNight ? <Moon size={14} /> : <Sun size={14} />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 leading-tight">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {tpl.startTime} — {tpl.endTime}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="shrink-0 bg-amber-600 text-white p-1 rounded-full text-[10px] flex items-center justify-center">
                            <CheckCircle2 size={13} />
                          </span>
                        )}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-sans">
                        <span>Grace: {tpl.gracePeriod || 15} mins</span>
                        <span>Lunch: {tpl.lunchDuration || 45} mins</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Shift Selection Status Feedback */}
            {selectedTemplate && (
              <div className="p-2.5 rounded-lg bg-amber-100/70 border border-amber-200/80 text-xs text-amber-900 flex items-center gap-2">
                <CheckCircle2 size={15} className="text-amber-700 shrink-0" />
                <div>
                  <span className="font-semibold">Selected Shift:</span> {selectedTemplate.name} (
                  {selectedTemplate.startTime} - {selectedTemplate.endTime}) with{' '}
                  {selectedTemplate.gracePeriod}m grace arrival.
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: ASSIGNEE SELECTION */}
          <div className="p-4 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
              <Users size={15} className="text-amber-600" />
              <span>Assignee Workforce Target</span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAssignData({ ...assignData, targetType: 'SPECIFIC' })}
                className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all ${
                  assignData.targetType === 'SPECIFIC'
                    ? 'border-amber-500 bg-white text-amber-700 shadow-2xs ring-1 ring-amber-500/20'
                    : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:bg-white'
                }`}
              >
                Specific Worker
              </button>
              <button
                type="button"
                onClick={() => setAssignData({ ...assignData, targetType: 'ALL_DIRECT' })}
                className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all ${
                  assignData.targetType === 'ALL_DIRECT'
                    ? 'border-amber-500 bg-white text-amber-700 shadow-2xs ring-1 ring-amber-500/20'
                    : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:bg-white'
                }`}
              >
                All Direct Payroll
              </button>
              <button
                type="button"
                onClick={() => setAssignData({ ...assignData, targetType: 'ALL_CONTRACTOR' })}
                className={`py-2 px-3 rounded-lg border font-semibold text-center transition-all ${
                  assignData.targetType === 'ALL_CONTRACTOR'
                    ? 'border-amber-500 bg-white text-amber-700 shadow-2xs ring-1 ring-amber-500/20'
                    : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:bg-white'
                }`}
              >
                All Contractors
              </button>
            </div>

            {assignData.targetType === 'SPECIFIC' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Construction Worker *
                </label>
                <select
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={assignData.employeeId}
                  onChange={(e) => setAssignData({ ...assignData, employeeId: e.target.value })}
                >
                  <option value="">-- Choose Worker from Roster --</option>
                  {employees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.code || 'EMP'}) — {emp.trade?.name || 'General Construction'}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* STEP 3: SCHEDULE DATE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50/90 rounded-xl border border-slate-200/90">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Schedule Date *
              </label>
              <div className="relative">
                <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={assignData.date}
                  onChange={(e) => setAssignData({ ...assignData, date: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quick Date Picker
              </label>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAssignData({ ...assignData, date: '2026-09-21' })}
                >
                  Today (21 Sep)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAssignData({ ...assignData, date: '2026-09-22' })}
                >
                  Tomorrow (22 Sep)
                </Button>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={assignRosterMutation.isPending}
              onClick={() => setIsAssignModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!assignData.shiftTemplateId}
              isLoading={assignRosterMutation.isPending}
            >
              Confirm Shift Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE SHIFT TEMPLATE MODAL: Automatically Intimates Standard Presets & Active Shifts */}
      <Modal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        title="Create Shift Template"
        description="Establish operational hours, night shifts, and grace arrival windows."
        maxWidth="xl"
      >
        <form onSubmit={handleCreateTemplateSubmit} className="space-y-4">
          {templateSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              <span>{templateSuccess}</span>
            </div>
          )}

          {/* AVAILABLE PRESETS INTIMATION: Click to auto-fill */}
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Sparkles size={14} className="text-amber-600" />
                <span>Available Standard Shift Presets</span>
              </div>
              <span className="text-[11px] text-amber-700 font-semibold bg-amber-100/70 px-2 py-0.5 rounded-full">
                Click to Auto-Fill
              </span>
            </div>

            <p className="text-xs text-slate-500">
              Select any pre-configured construction shift below to immediately auto-fill standard timings:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STANDARD_SHIFT_PRESETS.map((preset, idx) => {
                const isSelected = selectedPresetIndex === idx;
                const isNight = preset.type === 'NIGHT';

                return (
                  <div
                    key={preset.name}
                    onClick={() => handleSelectPreset(preset, idx)}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/90 shadow-2xs ring-1 ring-amber-500/30'
                        : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        {isNight ? (
                          <Moon size={12} className="text-indigo-600" />
                        ) : (
                          <Sun size={12} className="text-amber-600" />
                        )}
                        {preset.shortName}
                      </span>
                      <span className="text-[10px] font-mono font-medium text-slate-600">
                        {preset.startTime} — {preset.endTime}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                      {preset.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ACTIVE SHIFTS INTIMATION: Shows what's already running on site */}
          {templates.length > 0 && (
            <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/70 text-xs text-amber-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-amber-800">
                <Info size={13} className="text-amber-600" />
                <span>Currently Active Shifts on Site ({templates.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templates.map((t: any) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[11px] text-slate-700 font-mono"
                  >
                    <span className="font-semibold text-slate-900">{t.name}:</span> {t.startTime}-{t.endTime}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOM SHIFT FORM INPUTS */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shift Name *</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                placeholder="e.g. General Site Day Shift (08:00 - 17:00)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time *</label>
                <input
                  type="time"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Time *</label>
                <input
                  type="time"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={formData.endTime}
                  onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Grace Window (Minutes)
                </label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={formData.gracePeriod}
                  onChange={(e) => setFormData({ ...formData, gracePeriod: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lunch Break (Minutes)
                </label>
                <input
                  type="number"
                  min="0"
                  max="120"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={formData.lunchDuration}
                  onChange={(e) => setFormData({ ...formData, lunchDuration: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsTemplateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={createTemplateMutation.isPending}
            >
              Save Shift Template
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
