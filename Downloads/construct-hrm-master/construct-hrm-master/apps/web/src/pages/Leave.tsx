import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../lib/AuthContext';
import {
  Calendar,
  FileText,
  CheckCircle,
  XCircle,
  ExternalLink,
  Plus,
  Clock,
  ShieldCheck,
  Search,
  AlertCircle,
  Users,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Leave() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isManagerOrAdmin = ['OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'PLATFORM_ADMIN'].includes(user?.role || '');
  const isHrOrOwner = ['OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PLATFORM_ADMIN'].includes(user?.role || '');

  // Tabs
  const [activeTab, setActiveTab] = useState<'queue' | 'requests' | 'balances' | 'types'>('queue');
  const [queueFilter, setQueueFilter] = useState<string>('PENDING');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modals
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [selectedRejectRequest, setSelectedRejectRequest] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedBalanceRecord, setSelectedBalanceRecord] = useState<any | null>(null);
  const [adjustData, setAdjustData] = useState({ allocatedChange: 0, reason: '' });
  const [isNewTypeModalOpen, setIsNewTypeModalOpen] = useState(false);
  const [newTypeData, setNewTypeData] = useState({
    name: '',
    code: '',
    description: '',
    annualAllocation: 12,
    isPaid: true,
    requiresProof: false,
    carryForward: false,
    maxCarryForward: 0,
  });

  // Apply Form State
  const [applyForm, setApplyForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    isHalfDay: false,
    halfDay: 'FIRST_HALF',
    reason: '',
    proofDocumentUrl: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Queries
  const { data: summary, isLoading: isLoadingSummary } = useQuery({
    queryKey: ['leaveSummary'],
    queryFn: () => apiClient<any>('/leave/summary'),
  });

  const { data: leaveTypes = [] } = useQuery({
    queryKey: ['leaveTypes'],
    queryFn: () => apiClient<any[]>('/leave/types'),
  });

  const { data: requests = [], isLoading: isLoadingRequests } = useQuery({
    queryKey: ['leaveRequests', queueFilter],
    queryFn: async () => {
      const param = queueFilter === 'ALL' ? '' : `?status=${queueFilter}`;
      return apiClient<any[]>(`/leave/requests${param}`);
    },
  });

  const { data: allBalances = [], isLoading: isLoadingBalances } = useQuery({
    queryKey: ['leaveBalances', searchTerm],
    queryFn: () => {
      const param = searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : '';
      return apiClient<any[]>(`/leave/balances${param}`);
    },
    enabled: activeTab === 'balances' && isHrOrOwner,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['activeEmployeesForLeave'],
    queryFn: () => apiClient<any[]>('/employees'),
  });

  // Selected employee's balance when applying
  const { data: applicantBalances = [] } = useQuery({
    queryKey: ['applicantBalances', applyForm.employeeId],
    queryFn: () => apiClient<any[]>(`/leave/balances/${applyForm.employeeId}`),
    enabled: Boolean(applyForm.employeeId),
  });

  // Mutations
  const approveMutation = useMutation({
    mutationFn: async ({ id, level, comments }: { id: string; level: 'SUPERVISOR' | 'HR'; comments?: string }) => {
      return apiClient<any>(`/leave/requests/${id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ level, comments }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
      queryClient.invalidateQueries({ queryKey: ['leaveSummary'] });
      queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      return apiClient<any>(`/leave/requests/${id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
      queryClient.invalidateQueries({ queryKey: ['leaveSummary'] });
      queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
      setIsRejectModalOpen(false);
      setSelectedRejectRequest(null);
      setRejectionReason('');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiClient<any>(`/leave/requests/${id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Cancelled by applicant' }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
      queryClient.invalidateQueries({ queryKey: ['leaveSummary'] });
      queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient<any>(`/leave/requests/${payload.employeeId}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
      queryClient.invalidateQueries({ queryKey: ['leaveSummary'] });
      queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
      queryClient.invalidateQueries({ queryKey: ['applicantBalances'] });
      setIsApplyModalOpen(false);
      setFormError(null);
      setApplyForm({
        employeeId: '',
        leaveTypeId: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        isHalfDay: false,
        halfDay: 'FIRST_HALF',
        reason: '',
        proofDocumentUrl: '',
      });
    },
    onError: (err: any) => {
      setFormError(err.message || 'Failed to submit leave application');
    },
  });

  const adjustMutation = useMutation({
    mutationFn: async ({ id, allocatedChange, reason }: { id: string; allocatedChange: number; reason: string }) => {
      return apiClient<any>(`/leave/balances/${id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ allocatedChange, reason }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
      setIsAdjustModalOpen(false);
      setSelectedBalanceRecord(null);
      setAdjustData({ allocatedChange: 0, reason: '' });
    },
  });

  const createTypeMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiClient<any>('/leave/types', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaveTypes'] });
      setIsNewTypeModalOpen(false);
      setNewTypeData({
        name: '',
        code: '',
        description: '',
        annualAllocation: 12,
        isPaid: true,
        requiresProof: false,
        carryForward: false,
        maxCarryForward: 0,
      });
    },
  });

  // Calculate estimated working days excluding Sundays
  const calculateEstimatedDays = (startStr: string, endStr: string, isHalf: boolean) => {
    if (isHalf) return 0.5;
    const start = new Date(startStr);
    const end = new Date(endStr);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;

    let workingDays = 0;
    const curr = new Date(start);
    while (curr <= end) {
      if (curr.getDay() !== 0) {
        workingDays += 1;
      }
      curr.setDate(curr.getDate() + 1);
    }
    return workingDays === 0 ? 1 : workingDays;
  };

  const selectedTypeObj = leaveTypes.find((t) => t.id === applyForm.leaveTypeId);
  const selectedBalanceObj = applicantBalances.find((b: any) => b.leaveTypeId === applyForm.leaveTypeId);
  const estimatedDays = calculateEstimatedDays(applyForm.startDate, applyForm.endDate, applyForm.isHalfDay);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'HR_APPROVED':
        return <Badge variant="success" size="sm" dot>Approved</Badge>;
      case 'SUPERVISOR_APPROVED':
        return <Badge variant="info" size="sm" dot>Supervisor Cleared (Pending HR)</Badge>;
      case 'PENDING':
        return <Badge variant="warning" size="sm" dot>Supervisor Review</Badge>;
      case 'REJECTED':
        return <Badge variant="danger" size="sm" dot>Rejected</Badge>;
      case 'CANCELLED':
        return <Badge variant="neutral" size="sm" dot>Cancelled</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Leave & Absence Management</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              Two-Tier Engine
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Site supervisor clearance, central HR statutory validation, automated muster synchronization, and quota enforcement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHrOrOwner && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus size={15} />}
              onClick={() => setIsNewTypeModalOpen(true)}
            >
              New Leave Policy
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus size={16} />}
            onClick={() => {
              if (employees.length > 0 && !applyForm.employeeId) {
                setApplyForm((prev) => ({ ...prev, employeeId: employees[0].id }));
              }
              if (leaveTypes.length > 0 && !applyForm.leaveTypeId) {
                setApplyForm((prev) => ({ ...prev, leaveTypeId: leaveTypes[0].id }));
              }
              setFormError(null);
              setIsApplyModalOpen(true);
            }}
          >
            Apply for Leave
          </Button>
        </div>
      </div>

      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Today on Leave</p>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {isLoadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.todayOnLeaveCount ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">workers</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {summary?.todayOnLeaveWorkers?.length > 0
              ? `${summary.todayOnLeaveWorkers.map((w: any) => w.name).slice(0, 2).join(', ')}${summary.todayOnLeaveWorkers.length > 2 ? ` +${summary.todayOnLeaveWorkers.length - 2} more` : ''}`
              : 'Zero unscheduled absences today'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Supervisor Clearance</p>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock size={16} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600">
              {isLoadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.pendingSupervisorCount ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">pending</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Tier 1 site crew coverage review</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Central HR Approval</p>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-purple-600">
              {isLoadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.pendingHrCount ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">ready for validation</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Tier 2 compliance & muster sync</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Approved This Month</p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle size={16} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">
              {isLoadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.approvedThisMonthCount ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">grants</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Statutory records updated in muster</p>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'queue', label: 'Approvals Queue', count: (summary?.pendingSupervisorCount || 0) + (summary?.pendingHrCount || 0) },
          { id: 'requests', label: 'All Applications' },
          ...(isHrOrOwner ? [{ id: 'balances', label: 'Worker Balances Register' }] : []),
          { id: 'types', label: 'Leave Policies & Types', count: leaveTypes.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: APPROVALS QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'PENDING', label: 'Supervisor Review' },
                { id: 'SUPERVISOR_APPROVED', label: 'HR Review' },
                { id: 'HR_APPROVED', label: 'Approved' },
                { id: 'REJECTED', label: 'Rejected' },
                { id: 'ALL', label: 'All Statuses' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setQueueFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    queueFilter === pill.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <span className="text-xs font-mono text-slate-500">
              {requests.length} Requests Found
            </span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Leave Requests & Workflow Clearance</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingRequests ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-xl" />
                  ))}
                </div>
              ) : requests.length === 0 ? (
                <EmptyState
                  icon={<Calendar size={28} className="text-blue-500" />}
                  title={`No ${queueFilter !== 'ALL' ? queueFilter.toLowerCase().replace('_', ' ') : ''} leave requests`}
                  description="All worker leave applications have been cleared or none match the selected filter."
                />
              ) : (
                <div className="space-y-4">
                  {requests.map((req: any) => {
                    const isSupervisorPending = req.status === 'PENDING';
                    const isHrPending = req.status === 'SUPERVISOR_APPROVED';

                    return (
                      <div
                        key={req.id}
                        className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                      >
                        {/* Worker and Details */}
                        <div className="flex items-start gap-4">
                          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                            {req.employee?.firstName?.[0]}
                            {req.employee?.lastName?.[0]}
                          </div>

                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">
                                {req.employee?.firstName} {req.employee?.lastName}
                              </h4>
                              <span className="text-xs text-slate-500 font-mono">
                                ({req.employee?.code || 'EMP-DIR'})
                              </span>
                              <Badge variant="orange" size="sm">
                                {req.employee?.trade?.name || 'Site Crew'}
                              </Badge>
                              <Badge variant={req.leaveType?.isPaid ? 'success' : 'neutral'} size="sm">
                                {req.leaveType?.name || 'Casual Leave'}
                              </Badge>
                              <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                {req.days} {req.days === 1 ? 'day' : 'days'}
                                {req.halfDay && ` (${req.halfDay.replace('_', ' ')})`}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
                              <span className="flex items-center gap-1.5">
                                <Calendar size={13} className="text-slate-400" />
                                {new Date(req.startDate).toLocaleDateString()} &rarr; {new Date(req.endDate).toLocaleDateString()}
                              </span>
                              <span>&bull;</span>
                              <span>Applied: {new Date(req.createdAt).toLocaleDateString()}</span>
                            </div>

                            {req.reason && (
                              <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 italic leading-relaxed max-w-2xl">
                                "{req.reason}"
                              </p>
                            )}

                            {req.rejectionReason && (
                              <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-200 leading-relaxed max-w-2xl">
                                <strong>Rejection Reason:</strong> {req.rejectionReason}
                              </p>
                            )}

                            {req.proofDocumentUrl && (
                              <a
                                href={req.proofDocumentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                <FileText size={13} />
                                <span>View Medical / Proof Document</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Status Stepper & Clearance Action Buttons */}
                        <div className="flex flex-col sm:flex-row lg:flex-col items-end gap-3 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                          {getStatusBadge(req.status)}

                          {/* Tier 1: Supervisor Clearance */}
                          {isSupervisorPending && isManagerOrAdmin && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<CheckCircle size={15} />}
                                isLoading={approveMutation.isPending}
                                onClick={() =>
                                  approveMutation.mutate({
                                    id: req.id,
                                    level: isHrOrOwner ? 'HR' : 'SUPERVISOR',
                                    comments: 'Supervisor operational clearance verified.',
                                  })
                                }
                              >
                                {isHrOrOwner ? 'Direct HR Approve' : 'Supervisor Clearance'}
                              </Button>

                              <Button
                                variant="danger"
                                size="sm"
                                leftIcon={<XCircle size={15} />}
                                onClick={() => {
                                  setSelectedRejectRequest(req);
                                  setRejectionReason('');
                                  setIsRejectModalOpen(true);
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          )}

                          {/* Tier 2: HR Final Clearance */}
                          {isHrPending && isHrOrOwner && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="success"
                                size="sm"
                                leftIcon={<CheckCircle size={15} />}
                                isLoading={approveMutation.isPending}
                                onClick={() =>
                                  approveMutation.mutate({
                                    id: req.id,
                                    level: 'HR',
                                    comments: 'Final statutory compliance cleared and daily attendance synchronized.',
                                  })
                                }
                              >
                                HR Final Approve
                              </Button>

                              <Button
                                variant="danger"
                                size="sm"
                                leftIcon={<XCircle size={15} />}
                                onClick={() => {
                                  setSelectedRejectRequest(req);
                                  setRejectionReason('');
                                  setIsRejectModalOpen(true);
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: ALL APPLICATIONS & MY REQUESTS */}
      {activeTab === 'requests' && (
        <Card>
          <CardHeader>
            <CardTitle>Organization Leave Applications Register</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="pb-3">Worker / Code</th>
                    <th className="pb-3">Leave Type</th>
                    <th className="pb-3">Duration & Dates</th>
                    <th className="pb-3">Days</th>
                    <th className="pb-3">Reason</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3">
                        <div className="font-semibold text-slate-900">
                          {r.employee?.firstName} {r.employee?.lastName}
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono">{r.employee?.code}</span>
                      </td>
                      <td className="py-3">
                        <Badge variant={r.leaveType?.isPaid ? 'success' : 'neutral'} size="sm">
                          {r.leaveType?.name}
                        </Badge>
                      </td>
                      <td className="py-3 font-mono text-slate-600">
                        {new Date(r.startDate).toLocaleDateString()} &rarr; {new Date(r.endDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 font-bold text-slate-800">
                        {r.days} {r.halfDay && `(${r.halfDay.replace('_', ' ')})`}
                      </td>
                      <td className="py-3 text-slate-600 max-w-xs truncate" title={r.reason || ''}>
                        {r.reason || '—'}
                      </td>
                      <td className="py-3">{getStatusBadge(r.status)}</td>
                      <td className="py-3 text-right">
                        {(r.status === 'PENDING' || r.status === 'SUPERVISOR_APPROVED') && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-rose-600 border-rose-200 hover:bg-rose-50"
                            onClick={() => cancelMutation.mutate(r.id)}
                            isLoading={cancelMutation.isPending}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: WORKER LEAVE BALANCES REGISTER */}
      {activeTab === 'balances' && isHrOrOwner && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle>Worker Leave Quota & Entitlement Register</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Statutory annual allocation, consumed days, pending reservations, and active available balances.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search worker by name or code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg w-64 text-slate-900"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingBalances ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-lg" />
                ))}
              </div>
            ) : allBalances.length === 0 ? (
              <EmptyState
                icon={<Users size={28} className="text-slate-400" />}
                title="No worker balances found"
                description="No active workers found matching your query."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="pb-3">Worker Code</th>
                      <th className="pb-3">Worker Name</th>
                      <th className="pb-3">Trade / Role</th>
                      <th className="pb-3">Casual Leave (CL)</th>
                      <th className="pb-3">Medical Leave (SL)</th>
                      <th className="pb-3">Earned Leave (EL)</th>
                      <th className="pb-3">Loss of Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allBalances.map((item: any) => {
                      const cl = item.balances.find((b: any) => b.leaveType?.name.includes('Casual')) || {};
                      const sl = item.balances.find((b: any) => b.leaveType?.name.includes('Sick') || b.leaveType?.name.includes('Medical')) || {};
                      const el = item.balances.find((b: any) => b.leaveType?.name.includes('Earned')) || {};
                      const lop = item.balances.find((b: any) => b.leaveType?.name.includes('Loss of Pay')) || {};

                      return (
                        <tr key={item.employeeId} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 font-mono font-semibold text-slate-800">{item.code}</td>
                          <td className="py-3 font-semibold text-slate-900">{item.name}</td>
                          <td className="py-3 text-slate-600">{item.trade}</td>

                          {/* CL Column */}
                          <td className="py-3">
                            {cl.id ? (
                              <div className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                <span>
                                  Avail: <strong>{cl.available}</strong> / {cl.allocated}
                                </span>
                                <button
                                  onClick={() => {
                                    setSelectedBalanceRecord({ ...cl, employeeName: item.name });
                                    setAdjustData({ allocatedChange: 0, reason: '' });
                                    setIsAdjustModalOpen(true);
                                  }}
                                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                                >
                                  Adjust
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* SL Column */}
                          <td className="py-3">
                            {sl.id ? (
                              <div className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                <span>
                                  Avail: <strong>{sl.available}</strong> / {sl.allocated}
                                </span>
                                <button
                                  onClick={() => {
                                    setSelectedBalanceRecord({ ...sl, employeeName: item.name });
                                    setAdjustData({ allocatedChange: 0, reason: '' });
                                    setIsAdjustModalOpen(true);
                                  }}
                                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                                >
                                  Adjust
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* EL Column */}
                          <td className="py-3">
                            {el.id ? (
                              <div className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                <span>
                                  Avail: <strong>{el.available}</strong> / {el.allocated}
                                </span>
                                <button
                                  onClick={() => {
                                    setSelectedBalanceRecord({ ...el, employeeName: item.name });
                                    setAdjustData({ allocatedChange: 0, reason: '' });
                                    setIsAdjustModalOpen(true);
                                  }}
                                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                                >
                                  Adjust
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* LOP Column */}
                          <td className="py-3 text-slate-600">
                            {lop.used ? `${lop.used} days taken` : '0 days'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 4: LEAVE POLICIES & TYPES */}
      {activeTab === 'types' && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <div>
              <CardTitle>Configured Leave Types & Statutory Policies</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                BOCW Act, Factories Act, and company policy leave entitlements and carry forward ceilings.
              </p>
            </div>
            {isHrOrOwner && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus size={15} />}
                onClick={() => setIsNewTypeModalOpen(true)}
              >
                Create Leave Type
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {leaveTypes.map((type: any) => (
                <div key={type.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{type.name}</span>
                    <Badge variant={type.isPaid ? 'success' : 'neutral'} size="sm">
                      {type.isPaid ? 'Paid Leave' : 'Unpaid (LOP)'}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-500 min-h-[32px] leading-relaxed">
                    {type.description || 'Statutory employee leave allowance.'}
                  </p>

                  <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Annual Quota:</span>
                      <span className="font-bold text-slate-800">{type.annualAllocation} Days / Year</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Medical Proof Required:</span>
                      <span className="font-medium text-slate-800">{type.requiresProof ? 'Yes (>2 days)' : 'No'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Carry Forward:</span>
                      <span className="font-medium text-slate-800">
                        {type.carryForward ? `Yes (Max ${type.maxCarryForward || 30})` : 'Lapses at Year End'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: APPLY FOR LEAVE                                                  */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        title="Apply for Leave (छुट्टी का आवेदन)"
        description="Submit leave application for two-tier site supervisor clearance and central HR validation."
        maxWidth="lg"
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Worker Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Worker / Employee <span className="text-rose-500">*</span>
            </label>
            <select
              value={applyForm.employeeId}
              onChange={(e) => setApplyForm((prev) => ({ ...prev, employeeId: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-500"
            >
              {employees.map((emp: any) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'Worker'}
                </option>
              ))}
            </select>
          </div>

          {/* Leave Type Picker & Balance Preview */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Leave Type <span className="text-rose-500">*</span>
            </label>
            <select
              value={applyForm.leaveTypeId}
              onChange={(e) => setApplyForm((prev) => ({ ...prev, leaveTypeId: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-500"
            >
              {leaveTypes.map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.isPaid ? 'Paid' : 'Unpaid'})
                </option>
              ))}
            </select>

            {selectedBalanceObj && (
              <div className="mt-1.5 p-2 bg-blue-50/70 border border-blue-100 rounded text-xs flex items-center justify-between text-blue-900">
                <span>Current Available Balance: <strong>{selectedBalanceObj.available} days</strong></span>
                <span>Annual Allocation: {selectedBalanceObj.allocated} days</span>
              </div>
            )}
          </div>

          {/* Dates & Half-Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">From Date</label>
              <input
                type="date"
                value={applyForm.startDate}
                onChange={(e) =>
                  setApplyForm((prev) => ({
                    ...prev,
                    startDate: e.target.value,
                    endDate: prev.isHalfDay ? e.target.value : prev.endDate,
                  }))
                }
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">To Date</label>
              <input
                type="date"
                disabled={applyForm.isHalfDay}
                value={applyForm.endDate}
                onChange={(e) => setApplyForm((prev) => ({ ...prev, endDate: e.target.value }))}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Half-Day Toggle */}
          <div className="flex items-center gap-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={applyForm.isHalfDay}
                onChange={(e) =>
                  setApplyForm((prev) => ({
                    ...prev,
                    isHalfDay: e.target.checked,
                    endDate: e.target.checked ? prev.startDate : prev.endDate,
                  }))
                }
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Half Day Leave (0.5 Day)</span>
            </label>

            {applyForm.isHalfDay && (
              <select
                value={applyForm.halfDay}
                onChange={(e) => setApplyForm((prev) => ({ ...prev, halfDay: e.target.value }))}
                className="p-1 text-xs bg-white border border-slate-200 rounded text-slate-900"
              >
                <option value="FIRST_HALF">First Half (Morning Shift)</option>
                <option value="SECOND_HALF">Second Half (Afternoon Shift)</option>
              </select>
            )}
          </div>

          {/* Estimated Net Working Days Banner */}
          <div className="p-3 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-between text-xs text-slate-700">
            <span>
              Net Working Days Calculated: <strong>{estimatedDays} day(s)</strong>
            </span>
            <span className="text-[11px] text-slate-500">(Sundays excluded automatically)</span>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for Leave <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Village visit for family agricultural harvesting / Medical recovery"
              value={applyForm.reason}
              onChange={(e) => setApplyForm((prev) => ({ ...prev, reason: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          {/* Medical Proof URL if required */}
          {(selectedTypeObj?.requiresProof || applyForm.proofDocumentUrl) && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Medical / Proof Document URL {selectedTypeObj?.requiresProof && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="text"
                placeholder="https://storage.constructhrm.com/documents/medical-cert-01.pdf"
                value={applyForm.proofDocumentUrl}
                onChange={(e) => setApplyForm((prev) => ({ ...prev, proofDocumentUrl: e.target.value }))}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          )}

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsApplyModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={applyMutation.isPending}
              onClick={() => {
                if (!applyForm.employeeId) {
                  setFormError('Please select a worker');
                  return;
                }
                if (!applyForm.leaveTypeId) {
                  setFormError('Please select a leave type');
                  return;
                }
                if (!applyForm.reason || !applyForm.reason.trim()) {
                  setFormError('Reason for leave is required');
                  return;
                }
                applyMutation.mutate({
                  ...applyForm,
                  days: estimatedDays,
                });
              }}
            >
              Submit Leave Application
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 2: REJECT WITH MANDATORY REASON                                     */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="Reject Leave Application"
        description="Provide a valid explanation for rejection. This reason will be logged and sent to the worker."
        maxWidth="md"
      >
        <div className="space-y-4">
          {selectedRejectRequest && (
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700 space-y-1">
              <p>
                <strong>Worker:</strong> {selectedRejectRequest.employee?.firstName} {selectedRejectRequest.employee?.lastName} ({selectedRejectRequest.employee?.code})
              </p>
              <p>
                <strong>Dates:</strong> {new Date(selectedRejectRequest.startDate).toLocaleDateString()} &rarr; {new Date(selectedRejectRequest.endDate).toLocaleDateString()} ({selectedRejectRequest.days} days)
              </p>
              <p>
                <strong>Leave Type:</strong> {selectedRejectRequest.leaveType?.name}
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rejection Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Critical concrete slab pouring scheduled for this date requiring full crew presence."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={rejectMutation.isPending}
              onClick={() => {
                if (!rejectionReason.trim()) return;
                rejectMutation.mutate({
                  id: selectedRejectRequest.id,
                  reason: rejectionReason.trim(),
                });
              }}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 3: ADJUST WORKER BALANCE (HR Admin)                                 */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        title="Adjust Leave Quota / Credit Comp-Off"
        description="Manual allocation adjustment for employee leave balance with audit logging."
        maxWidth="md"
      >
        <div className="space-y-4">
          {selectedBalanceRecord && (
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <p><strong>Employee:</strong> {selectedBalanceRecord.employeeName}</p>
              <p><strong>Leave Type:</strong> {selectedBalanceRecord.leaveType?.name}</p>
              <p><strong>Current Allocated:</strong> {selectedBalanceRecord.allocated} days</p>
              <p><strong>Current Available:</strong> {selectedBalanceRecord.available} days</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Days to Credit / Debit (+/-) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="0.5"
              placeholder="+1 or -1"
              value={adjustData.allocatedChange}
              onChange={(e) => setAdjustData((prev) => ({ ...prev, allocatedChange: parseFloat(e.target.value) || 0 }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Adjustment Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Compensatory Off credited for working on Independence Day (15 Aug)"
              value={adjustData.reason}
              onChange={(e) => setAdjustData((prev) => ({ ...prev, reason: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsAdjustModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={adjustMutation.isPending}
              onClick={() => {
                if (!adjustData.reason.trim()) return;
                adjustMutation.mutate({
                  id: selectedBalanceRecord.id,
                  allocatedChange: adjustData.allocatedChange,
                  reason: adjustData.reason.trim(),
                });
              }}
            >
              Save Adjustment
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 4: CREATE NEW LEAVE TYPE / POLICY                                   */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isNewTypeModalOpen}
        onClose={() => setIsNewTypeModalOpen(false)}
        title="Create Leave Policy / Type"
        description="Configure statutory or internal leave rules for the organization."
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Policy Name</label>
            <input
              type="text"
              placeholder="e.g. Paternity Leave / Bereavement Leave"
              value={newTypeData.name}
              onChange={(e) => setNewTypeData((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Short Code</label>
              <input
                type="text"
                placeholder="e.g. PL"
                value={newTypeData.code}
                onChange={(e) => setNewTypeData((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Annual Days Quota</label>
              <input
                type="number"
                value={newTypeData.annualAllocation}
                onChange={(e) => setNewTypeData((prev) => ({ ...prev, annualAllocation: parseInt(e.target.value, 10) || 0 }))}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Policy Description</label>
            <textarea
              rows={2}
              placeholder="e.g. Granted to male employees upon child birth for up to 5 days."
              value={newTypeData.description}
              onChange={(e) => setNewTypeData((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div className="space-y-2 pt-1 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={newTypeData.isPaid}
                onChange={(e) => setNewTypeData((prev) => ({ ...prev, isPaid: e.target.checked }))}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Paid Leave (Contributes to paid days in payroll)</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={newTypeData.requiresProof}
                onChange={(e) => setNewTypeData((prev) => ({ ...prev, requiresProof: e.target.checked }))}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Requires Proof / Medical Certificate upload</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={newTypeData.carryForward}
                onChange={(e) => setNewTypeData((prev) => ({ ...prev, carryForward: e.target.checked }))}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Allow Unused Days Carry Forward to Next Year</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsNewTypeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={createTypeMutation.isPending}
              onClick={() => {
                if (!newTypeData.name) return;
                createTypeMutation.mutate(newTypeData);
              }}
            >
              Create Leave Policy
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
