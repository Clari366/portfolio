import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  HardHat,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CalendarCheck,
  Check,
  X,
  Phone,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export function SupervisorCrew() {
  const queryClient = useQueryClient();
  const todayStr = new Date().toISOString().split('T')[0];
  const [activeTab, setActiveTab] = useState<'crew' | 'approvals'>('crew');

  // Fetch supervisor's crew (scoped by API)
  const { data: crew = [], isLoading: crewLoading } = useQuery({
    queryKey: ['supervisor-crew'],
    queryFn: async () => apiClient<any[]>('/employees'),
  });

  // Fetch today's attendance
  const { data: attendanceList = [] } = useQuery({
    queryKey: ['attendance', todayStr],
    queryFn: async () => apiClient<any[]>(`/attendance/daily?date=${todayStr}`),
  });

  // Fetch pending approvals for supervisor
  const { data: pendingApprovals = [], isLoading: approvalsLoading } = useQuery({
    queryKey: ['supervisor-pending-approvals'],
    queryFn: async () => apiClient<any[]>('/approvals/pending'),
  });

  // Take action mutation
  const actionMutation = useMutation({
    mutationFn: async ({ id, action, comments }: { id: string; action: 'APPROVE' | 'REJECT'; comments?: string }) => {
      return apiClient<any>(`/approvals/requests/${id}/action`, {
        method: 'PATCH',
        body: JSON.stringify({ action, comments }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['supervisor-pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['exceptions'] });
    },
  });

  // Map attendance to crew
  const crewWithAttendance = crew.map((member: any) => {
    const att = attendanceList.find((a: any) => a.employeeId === member.id);
    return {
      ...member,
      attendance: att,
      status: att?.status || 'SCHEDULED',
    };
  });

  const presentCount = crewWithAttendance.filter((c) => c.status === 'PRESENT' || c.status === 'LATE').length;
  const lateCount = crewWithAttendance.filter((c) => c.status === 'LATE').length;
  const totalCrew = crew.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-orange-950 via-slate-900 to-slate-900 border border-orange-900/40 p-6 rounded-2xl text-white shadow-md">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-orange-500/20 text-orange-300 text-xs font-bold mb-2 border border-orange-500/30">
            <HardHat size={13} />
            <span>Foreman Operations Dashboard</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">My Site Crew & Fast Approvals</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Real-time crew muster, shift oversight, and instant authorization for late arrivals & overtime.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950/60 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('crew')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'crew' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            Crew Roster ({totalCrew})
          </button>
          <button
            onClick={() => setActiveTab('approvals')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'approvals' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>Approvals</span>
            {pendingApprovals.length > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-400 text-slate-950 text-[10px] rounded-full font-bold">
                {pendingApprovals.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Crew On Site Today</p>
              <p className="text-2xl font-bold text-white mt-1">
                {presentCount} <span className="text-sm font-normal text-slate-400">/ {totalCrew} present</span>
              </p>
              <p className="text-xs text-emerald-400 mt-1">
                {totalCrew > 0 ? Math.round((presentCount / totalCrew) * 100) : 0}% turnout rate
              </p>
            </div>
            <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl border border-emerald-500/20">
              <CalendarCheck size={22} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Late Arrivals</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{lateCount}</p>
              <p className="text-xs text-slate-400 mt-1">Requires supervisor clearance</p>
            </div>
            <div className="p-3 bg-amber-500/15 text-amber-400 rounded-xl border border-amber-500/20">
              <Clock size={22} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Authorizations</p>
              <p className="text-2xl font-bold text-white mt-1">{pendingApprovals.length}</p>
              <p className="text-xs text-orange-400 mt-1">Leave & exception requests</p>
            </div>
            <div className="p-3 bg-orange-500/15 text-orange-400 rounded-xl border border-orange-500/20">
              <AlertTriangle size={22} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Area */}
      {activeTab === 'crew' ? (
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader className="border-b border-slate-800 pb-4">
            <CardTitle className="text-base text-white flex items-center justify-between">
              <span>My Assigned Crew Roster (Site A - Underground Station)</span>
              <span className="text-xs font-normal text-slate-400">{todayStr}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3">Worker Name</th>
                    <th className="px-5 py-3">Trade / Skill</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">First Punch In</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Quick Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-300">
                  {crewLoading ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                        Loading crew...
                      </td>
                    </tr>
                  ) : crewWithAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                        No workers assigned to this crew yet.
                      </td>
                    </tr>
                  ) : (
                    crewWithAttendance.map((m: any) => (
                      <tr key={m.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-white">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-orange-400 text-xs">
                              {m.firstName[0]}
                              {m.lastName[0]}
                            </div>
                            <div>
                              <p className="font-semibold text-white">
                                {m.firstName} {m.lastName}
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono">{m.code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-300">{m.trade?.name || 'General Construction'}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              m.employmentType === 'DIRECT'
                                ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                : 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                            }`}
                          >
                            {m.employmentType}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-slate-300">
                          {m.attendance?.firstPunchIn
                            ? new Date(m.attendance.firstPunchIn).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              m.status === 'PRESENT'
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : m.status === 'LATE'
                                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                : 'bg-red-500/15 text-red-400 border border-red-500/30'
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <a
                            href={`tel:${m.phone || ''}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700"
                          >
                            <Phone size={12} />
                            <span>{m.phone || 'Call'}</span>
                          </a>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Approvals Tab */
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader className="border-b border-slate-800 pb-4">
            <CardTitle className="text-base text-white">Pending Crew Authorization Requests</CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            {approvalsLoading ? (
              <p className="text-center py-6 text-slate-500 text-xs">Loading pending requests...</p>
            ) : pendingApprovals.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <CheckCircle2 size={32} className="mx-auto text-emerald-400 opacity-60" />
                <p className="text-sm font-semibold text-white">All clear!</p>
                <p className="text-xs text-slate-400">No pending approvals for your crew right now.</p>
              </div>
            ) : (
              pendingApprovals.map((req: any) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="orange" className="bg-orange-500/20 text-orange-300 border-orange-500/30 text-[10px]">
                        {req.entityType.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        Requested on {new Date(req.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Request from crew member #{req.targetEmployeeId?.slice(0, 8)}...
                    </p>
                    <p className="text-xs text-slate-300">
                      Step {req.currentStep} of {req.chain?.name || 'Workflow'} — Awaiting Supervisor authorization
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<X size={14} />}
                      onClick={() => actionMutation.mutate({ id: req.id, action: 'REJECT' })}
                      className="border-red-800/60 text-red-400 hover:bg-red-950/40 text-xs"
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<Check size={14} />}
                      onClick={() => actionMutation.mutate({ id: req.id, action: 'APPROVE' })}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                    >
                      Authorize
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
