import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../lib/AuthContext';
import {
  Timer,
  Clock,
  Plus,
  DollarSign,
  AlertCircle,
} from 'lucide-react';

export function Overtime() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userRole = user?.role || 'EMPLOYEE';
  const isApprover = ['OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR'].includes(userRole);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');

  const [formData, setFormData] = useState({
    employeeId: '',
    projectId: '',
    siteId: '',
    date: new Date().toISOString().split('T')[0],
    hoursRequested: '2.5',
    reason: 'Continuous concrete pour on Station Box slab',
    supervisorNote: '',
  });

  const { data: overtimeRecords = [], isLoading } = useQuery<any[]>({
    queryKey: ['overtime', selectedStatus],
    queryFn: () =>
      apiClient(
        selectedStatus ? `/overtime?status=${selectedStatus}` : '/overtime',
      ),
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees'],
    queryFn: () => apiClient('/employees'),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) =>
      apiClient('/overtime', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['overtime'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, hoursApproved, note }: { id: string; hoursApproved?: number; note?: string }) =>
      apiClient(`/overtime/${id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ hoursApproved, supervisorNote: note, hrNote: note }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['overtime'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient(`/overtime/${id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['overtime'] });
    },
  });

  const resetForm = () => {
    setFormData({
      employeeId: '',
      projectId: '',
      siteId: '',
      date: new Date().toISOString().split('T')[0],
      hoursRequested: '2.5',
      reason: 'Continuous concrete pour on Station Box slab',
      supervisorNote: '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const totalOvertimeHours = overtimeRecords.reduce(
    (acc, cur) => acc + (cur.hoursApproved || cur.hoursRequested || 0),
    0,
  );
  const totalOvertimeCost = overtimeRecords.reduce(
    (acc, cur) => acc + (cur.totalOvertimePay || 0),
    0,
  );
  const pendingCount = overtimeRecords.filter(
    (r) => r.status === 'PENDING_SUPERVISOR' || r.status === 'PENDING_HR',
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-500 mb-1">
            <Timer size={14} />
            Statutory Code on Wages (Section 14)
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Overtime Authorizations & Rate Engine
          </h1>
          <p className="text-sm text-slate-500">
            Automated double-rate (2.0x) statutory overtime tracking and two-tier approval workflow
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm rounded-xl transition-all shadow-sm shadow-amber-500/20"
        >
          <Plus size={16} />
          Submit OT Request
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total OT Hours</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Clock size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{totalOvertimeHours.toFixed(1)} hrs</p>
          <p className="text-xs text-slate-500 font-medium mt-1">Logged across all site shifts</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Statutory Overtime Pay</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <DollarSign size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">₹{totalOvertimeCost.toLocaleString()}</p>
          <p className="text-xs text-emerald-600 font-medium mt-1">Calculated at 2.0x normal wage rate</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Pending Authorizations</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <AlertCircle size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{pendingCount}</p>
          <p className="text-xs text-amber-600 font-medium mt-1">Awaiting Supervisor / HR Sign-off</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        {['', 'PENDING_SUPERVISOR', 'PENDING_HR', 'APPROVED', 'REJECTED'].map((st) => (
          <button
            key={st}
            onClick={() => setSelectedStatus(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              selectedStatus === st
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {st === '' ? 'All Claims' : st.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 tracking-tight">Overtime Ledger & Rate Application</h2>
          <span className="text-xs text-slate-500">{overtimeRecords.length} Records</span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 text-sm">Loading overtime ledger...</div>
        ) : overtimeRecords.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">No overtime records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Worker</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Hours Req / Appr</th>
                  <th className="py-3 px-4">Multiplier</th>
                  <th className="py-3 px-4">Calculated Pay</th>
                  <th className="py-3 px-4">Reason / Notes</th>
                  <th className="py-3 px-4">Status</th>
                  {isApprover && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overtimeRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {r.employee?.firstName} {r.employee?.lastName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {r.employee?.code}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600">
                      {new Date(r.date).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-800">
                      {r.hoursApproved ? `${r.hoursApproved} hrs (Approved)` : `${r.hoursRequested} hrs (Requested)`}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 font-mono">
                        {r.calculatedRateMultiplier || 2.0}x
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      ₹{r.totalOvertimePay?.toLocaleString() || 0}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {r.reason || 'Overtime work'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'REJECTED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    {isApprover && (
                      <td className="py-3 px-4 text-right space-x-2">
                        {r.status !== 'APPROVED' && r.status !== 'REJECTED' && (
                          <>
                            <button
                              onClick={() => approveMutation.mutate({ id: r.id })}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                const reason = prompt('Reason for rejection:');
                                if (reason) rejectMutation.mutate({ id: r.id, reason });
                              }}
                              className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-xs font-bold transition-colors"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Submit Overtime Request</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Worker *
                </label>
                <select
                  required
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                >
                  <option value="">Select Worker...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName} ({e.code}) — ₹{e.dailyRate}/day
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Overtime Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Hours Requested (2.0x Rate Multiplier) *
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={formData.hoursRequested}
                  onChange={(e) => setFormData({ ...formData, hoursRequested: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Site Activity Reason *
                </label>
                <textarea
                  required
                  rows={2}
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-xs disabled:opacity-50"
                >
                  Submit OT Claim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
