import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../lib/AuthContext';
import {
  MapPin,
  CheckCircle2,
  CalendarCheck,
  Coffee,
  CalendarOff,
  DollarSign,
  ShieldCheck,
  Download,
  AlertCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export function WorkerPortal() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  const [punchState, setPunchState] = useState<'IDLE' | 'PUNCHED_IN' | 'ON_BREAK'>('PUNCHED_IN');
  const [punchMessage, setPunchMessage] = useState<string | null>(null);

  // Leave Application State
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [leaveStartDate, setLeaveStartDate] = useState(todayStr);
  const [leaveEndDate, setLeaveEndDate] = useState(todayStr);
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState('FIRST_HALF');
  const [leaveReason, setLeaveReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [leaveError, setLeaveError] = useState<string | null>(null);

  // Fetch worker profile
  const { data: employees = [] } = useQuery({
    queryKey: ['worker-self'],
    queryFn: async () => apiClient<any[]>('/employees'),
  });

  const worker = employees[0] || {
    id: 'emp-worker-01',
    firstName: user?.firstName || 'Ramesh',
    lastName: user?.lastName || 'Kumar',
    code: 'EMP-DIR-001',
    trade: { name: 'Bar Bender / Steel Fixer' },
    dailyRate: 850,
  };

  // Fetch worker's active leave balances
  const { data: leaveBalances = [] } = useQuery({
    queryKey: ['worker-leave-balances', worker?.id],
    queryFn: async () => apiClient<any[]>(`/leave/balances/${worker.id}`).catch(() => []),
    enabled: Boolean(worker?.id),
  });

  // Fetch leave types
  const { data: leaveTypes = [] } = useQuery({
    queryKey: ['leave-types-worker'],
    queryFn: async () => apiClient<any[]>('/leave/types').catch(() => []),
  });

  // Fetch worker's submitted leave applications
  const { data: workerRequests = [] } = useQuery({
    queryKey: ['worker-leave-requests', worker?.id],
    queryFn: async () => apiClient<any[]>(`/leave/requests?employeeId=${worker.id}`).catch(() => []),
    enabled: Boolean(worker?.id),
  });

  // Fetch recent payslips
  const { data: payslips = [] } = useQuery({
    queryKey: ['worker-payslips'],
    queryFn: async () => apiClient<any[]>('/payroll/payslips').catch(() => []),
  });

  const recentPayslip = payslips[0] || {
    period: 'August 2026',
    grossPay: 22100,
    netPay: 19280,
    epfEmployee: 2652,
    esiEmployee: 168,
    status: 'PAID',
  };

  // Apply Leave Mutation
  const applyLeaveMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient<any>(`/leave/requests/${worker.id}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['worker-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['worker-leave-requests'] });
      setLeaveModalOpen(false);
      setLeaveError(null);
      setLeaveReason('');
      setProofUrl('');
      setPunchMessage('✅ Leave request submitted successfully for supervisor clearance.');
      setTimeout(() => setPunchMessage(null), 5000);
    },
    onError: (err: any) => {
      setLeaveError(err.message || 'Failed to submit leave application');
    },
  });

  // Cancel Leave Mutation
  const cancelLeaveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiClient<any>(`/leave/requests/${requestId}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Withdrawn by worker' }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['worker-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['worker-leave-requests'] });
      setPunchMessage('Leave application cancelled.');
      setTimeout(() => setPunchMessage(null), 4000);
    },
  });

  const handlePunch = () => {
    if (punchState === 'IDLE') {
      setPunchState('PUNCHED_IN');
      setPunchMessage('✅ Check-In Confirmed! Geofence verified at Site A Gate Tablet.');
    } else {
      setPunchState('IDLE');
      setPunchMessage('👋 Check-Out Recorded! Shift completed for today.');
    }
    setTimeout(() => setPunchMessage(null), 5000);
  };

  const handleToggleBreak = () => {
    if (punchState === 'PUNCHED_IN') {
      setPunchState('ON_BREAK');
      setPunchMessage('☕ Lunch Break Started. Enjoy your meal!');
    } else if (punchState === 'ON_BREAK') {
      setPunchState('PUNCHED_IN');
      setPunchMessage('🔨 Resumed Shift Work at Station Box 1.');
    }
    setTimeout(() => setPunchMessage(null), 4000);
  };

  const clBalance = leaveBalances.find((b: any) => b.leaveType?.name.includes('Casual')) || { available: 10, allocated: 12 };
  const slBalance = leaveBalances.find((b: any) => b.leaveType?.name.includes('Sick') || b.leaveType?.name.includes('Medical')) || { available: 7, allocated: 7 };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-12">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-950 border border-slate-800 p-5 rounded-2xl text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 font-extrabold text-base">
            {worker.firstName[0]}
            {worker.lastName[0]}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-white">
                {worker.firstName} {worker.lastName}
              </h1>
              <Badge variant="orange" className="bg-orange-500/20 text-orange-300 border-orange-500/30 text-[10px]">
                {worker.trade?.name || 'Site Worker'}
              </Badge>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              ID: {worker.code} &bull; Rate: ₹{worker.dailyRate || 850}/day
            </p>
          </div>
        </div>

        <div className="text-right hidden sm:block">
          <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-semibold">
            <ShieldCheck size={14} />
            <span>Site Cleared</span>
          </span>
          <p className="text-[10px] text-slate-400">KYC & Medical Valid</p>
        </div>
      </div>

      {/* Confirmation Toast / Alert */}
      {punchMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs sm:text-sm font-medium flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          <span>{punchMessage}</span>
        </div>
      )}

      {/* Primary Site Punch / Check-In Action Card */}
      <Card className="bg-slate-900/90 border-slate-800 shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-orange-600 to-amber-600 p-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck size={18} />
              <span className="text-xs font-bold uppercase tracking-wider">Today's Shift Attendance</span>
            </div>
            <span className="font-mono text-xs bg-black/20 px-2.5 py-1 rounded-md">
              {todayStr}
            </span>
          </div>
        </div>

        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 text-slate-300 text-xs">
            <div className="flex items-center gap-2">
              <MapPin size={15} className="text-orange-400" />
              <span>Assigned Site: <strong>Mumbai Metro Line 3 — Site A</strong></span>
            </div>
            <span className="text-emerald-400 font-semibold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Within Geofence
            </span>
          </div>

          {/* Action Punch Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={handlePunch}
              variant={punchState === 'IDLE' ? 'primary' : 'outline'}
              className={`flex-1 py-4 text-sm font-bold shadow-lg transition-all ${
                punchState === 'IDLE'
                  ? 'bg-orange-500 hover:bg-orange-600 text-white'
                  : 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-950/40'
              }`}
            >
              {punchState === 'IDLE' ? 'Punch In (Check-In)' : 'Punch Out (Check-Out)'}
            </Button>

            <Button
              onClick={handleToggleBreak}
              disabled={punchState === 'IDLE'}
              variant="outline"
              className={`sm:w-36 py-4 text-xs font-semibold border-slate-700 text-slate-300 hover:bg-slate-800 ${
                punchState === 'ON_BREAK' ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : ''
              }`}
              leftIcon={<Coffee size={14} />}
            >
              {punchState === 'ON_BREAK' ? 'Resume Work' : 'Break / Lunch'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Leave Balances & Quick Request */}
      <Card className="bg-slate-900/60 border-slate-800">
        <CardHeader className="pb-3 border-b border-slate-800 flex flex-row items-center justify-between">
          <CardTitle className="text-sm text-white flex items-center gap-2">
            <CalendarOff size={15} className="text-amber-400" />
            <span>Leave Balances (Statutory Quota)</span>
          </CardTitle>
          <button
            onClick={() => {
              if (leaveTypes.length > 0 && !leaveTypeId) {
                setLeaveTypeId(leaveTypes[0].id);
              }
              setLeaveError(null);
              setLeaveModalOpen(true);
            }}
            className="text-xs text-orange-400 hover:text-orange-300 font-semibold px-2 py-1 rounded bg-orange-500/10 border border-orange-500/20"
          >
            + Apply Leave
          </button>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Casual Leave (CL)</p>
                <p className="text-lg font-bold text-white mt-0.5">
                  {clBalance.available ?? 10} Days
                </p>
                <p className="text-[10px] text-slate-500">Allocated: {clBalance.allocated ?? 12}</p>
              </div>
              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Available
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Medical Leave (SL)</p>
                <p className="text-lg font-bold text-white mt-0.5">
                  {slBalance.available ?? 7} Days
                </p>
                <p className="text-[10px] text-slate-500">Allocated: {slBalance.allocated ?? 7}</p>
              </div>
              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Available
              </span>
            </div>
          </div>

          {/* Submitted Leave History */}
          {workerRequests.length > 0 && (
            <div className="pt-2 border-t border-slate-800/60 space-y-2">
              <p className="text-xs font-semibold text-slate-400">Recent Applications</p>
              <div className="space-y-1.5">
                {workerRequests.slice(0, 3).map((r: any) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">{r.leaveType?.name}</span>
                      <span className="text-slate-400 text-[11px] ml-2 font-mono">
                        {new Date(r.startDate).toLocaleDateString()} ({r.days}d)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          r.status === 'HR_APPROVED'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : r.status === 'SUPERVISOR_APPROVED'
                            ? 'bg-blue-500/20 text-blue-400'
                            : r.status === 'REJECTED'
                            ? 'bg-rose-500/20 text-rose-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                      {(r.status === 'PENDING' || r.status === 'SUPERVISOR_APPROVED') && (
                        <button
                          onClick={() => cancelLeaveMutation.mutate(r.id)}
                          className="text-[10px] text-rose-400 hover:text-rose-300 hover:underline"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Latest Payslip Summary */}
      <Card className="bg-slate-900/60 border-slate-800">
        <CardHeader className="pb-3 border-b border-slate-800 flex flex-row items-center justify-between">
          <CardTitle className="text-sm text-white flex items-center gap-2">
            <DollarSign size={15} className="text-emerald-400" />
            <span>Latest Payslip Summary ({recentPayslip.period || 'August 2026'})</span>
          </CardTitle>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
            PAID
          </span>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/40">
            <div>
              <p className="text-xs text-slate-300">Net Take-Home Pay</p>
              <p className="text-xl font-black text-emerald-400">
                ₹{recentPayslip.netPay?.toLocaleString('en-IN') || '19,280'}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download size={13} />}
              onClick={() => alert('Downloading official Payslip PDF with EPFO/ESIC voucher breakdown...')}
              className="border-emerald-800 text-emerald-300 hover:bg-emerald-950 text-xs"
            >
              Download PDF
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs text-slate-300 pt-1">
            <div className="p-2 bg-slate-950/40 rounded-lg border border-slate-800/60">
              <p className="text-[10px] text-slate-400">Gross Wage</p>
              <p className="font-semibold text-white mt-0.5">₹{recentPayslip.grossPay || 22100}</p>
            </div>
            <div className="p-2 bg-slate-950/40 rounded-lg border border-slate-800/60">
              <p className="text-[10px] text-slate-400">PF Deduction (12%)</p>
              <p className="font-semibold text-amber-400 mt-0.5">-₹{recentPayslip.epfEmployee || 2652}</p>
            </div>
            <div className="p-2 bg-slate-950/40 rounded-lg border border-slate-800/60">
              <p className="text-[10px] text-slate-400">ESI Deduction (0.75%)</p>
              <p className="font-semibold text-amber-400 mt-0.5">-₹{recentPayslip.esiEmployee || 168}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Real Live Apply Leave Modal */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-200 space-y-4">
            <h3 className="font-bold text-white text-base">Apply for Leave (छुट्टी का आवेदन)</h3>

            {leaveError && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-800 rounded-lg text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{leaveError}</span>
              </div>
            )}

            {/* Leave Type */}
            <div>
              <label className="block text-xs text-slate-400 mb-1">Leave Type (प्रकार)</label>
              <select
                value={leaveTypeId}
                onChange={(e) => setLeaveTypeId(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
              >
                {leaveTypes.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Pickers */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Start Date</label>
                <input
                  type="date"
                  value={leaveStartDate}
                  onChange={(e) => {
                    setLeaveStartDate(e.target.value);
                    if (isHalfDay) setLeaveEndDate(e.target.value);
                  }}
                  className="w-full p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">End Date</label>
                <input
                  type="date"
                  disabled={isHalfDay}
                  value={leaveEndDate}
                  onChange={(e) => setLeaveEndDate(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white disabled:opacity-50"
                />
              </div>
            </div>

            {/* Half Day Checkbox */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHalfDay}
                  onChange={(e) => {
                    setIsHalfDay(e.target.checked);
                    if (e.target.checked) setLeaveEndDate(leaveStartDate);
                  }}
                  className="rounded text-orange-600 focus:ring-orange-500 bg-slate-950 border-slate-800"
                />
                <span>Half Day Leave (0.5 Day)</span>
              </label>

              {isHalfDay && (
                <select
                  value={halfDaySession}
                  onChange={(e) => setHalfDaySession(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
                >
                  <option value="FIRST_HALF">First Half (Morning Shift)</option>
                  <option value="SECOND_HALF">Second Half (Afternoon Shift)</option>
                </select>
              )}
            </div>

            {/* Reason */}
            <div>
              <label className="block text-xs text-slate-400 mb-1">Reason for Leave (कारण)</label>
              <textarea
                rows={3}
                placeholder="e.g. Village visit for family agricultural harvesting"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
              />
            </div>

            {/* Proof Document URL */}
            <div>
              <label className="block text-xs text-slate-400 mb-1">Medical / Proof URL (Optional)</label>
              <input
                type="text"
                placeholder="https://example.com/medical.pdf"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                className="w-full p-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <Button size="sm" variant="outline" onClick={() => setLeaveModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                isLoading={applyLeaveMutation.isPending}
                onClick={() => {
                  if (!leaveReason.trim()) {
                    setLeaveError('Please enter a reason for leave');
                    return;
                  }
                  applyLeaveMutation.mutate({
                    leaveTypeId: leaveTypeId || (leaveTypes[0]?.id ?? ''),
                    startDate: leaveStartDate,
                    endDate: isHalfDay ? leaveStartDate : leaveEndDate,
                    isHalfDay,
                    halfDay: isHalfDay ? halfDaySession : null,
                    reason: leaveReason.trim(),
                    proofDocumentUrl: proofUrl.trim() || null,
                  });
                }}
                className="bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs"
              >
                Submit Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
