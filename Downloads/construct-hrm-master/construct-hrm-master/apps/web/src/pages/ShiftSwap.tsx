import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Repeat, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function ShiftSwap() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('ALL');
  
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newSwap, setNewSwap] = useState({
    requesterId: '',
    targetEmployeeId: '',
    requesterRosterId: '',
    targetRosterId: '',
    reason: ''
  });

  const { data: swaps = [], isLoading } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => apiClient<any[]>('/shift-swaps')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  const totalSwaps = swaps.length;
  const pending = swaps.filter((s: any) => ['PENDING', 'TARGET_ACCEPTED'].includes(s.status)).length;
  const approved = swaps.filter((s: any) => s.status === 'APPROVED').length;
  const rejected = swaps.filter((s: any) => ['TARGET_REJECTED', 'REJECTED'].includes(s.status)).length;

  const createMutation = useMutation({
    mutationFn: (data: any) => apiClient('/shift-swaps', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shift-swaps'] });
      setIsNewModalOpen(false);
    }
  });

  const respondMutation = useMutation({
    mutationFn: ({ id, accept }: { id: string, accept: boolean }) => 
      apiClient(`/shift-swaps/${id}/respond`, { method: 'PATCH', body: JSON.stringify({ accept }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shift-swaps'] })
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/shift-swaps/${id}/approve`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shift-swaps'] })
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/shift-swaps/${id}/cancel`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shift-swaps'] })
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED': return <Badge className="bg-emerald-500/10 text-emerald-400">Approved</Badge>;
      case 'PENDING': return <Badge className="bg-amber-500/10 text-amber-400">Pending</Badge>;
      case 'TARGET_ACCEPTED': return <Badge className="bg-blue-500/10 text-blue-400">Target Accepted</Badge>;
      case 'TARGET_REJECTED':
      case 'REJECTED': return <Badge className="bg-red-500/10 text-red-400">Rejected</Badge>;
      case 'CANCELLED': return <Badge className="bg-slate-500/10 text-slate-400">Cancelled</Badge>;
      default: return <Badge className="bg-slate-500/10 text-slate-400">{status}</Badge>;
    }
  };

  const filteredSwaps = filter === 'ALL' ? swaps : swaps.filter((s: any) => s.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Shift Swaps</h1>
        <Button onClick={() => setIsNewModalOpen(true)} variant="primary" leftIcon={<Repeat size={16} />}>Request Swap</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Total Requests</p>
            <p className="text-2xl font-bold text-white">{totalSwaps}</p>
          </div>
          <Repeat className="text-blue-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Pending</p>
            <p className="text-2xl font-bold text-white">{pending}</p>
          </div>
          <Clock className="text-amber-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Approved</p>
            <p className="text-2xl font-bold text-white">{approved}</p>
          </div>
          <CheckCircle className="text-emerald-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Rejected</p>
            <p className="text-2xl font-bold text-white">{rejected}</p>
          </div>
          <XCircle className="text-red-400" size={32} />
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-white">Swap Requests</h2>
          <select 
            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={filter} onChange={e => setFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="TARGET_ACCEPTED">Target Accepted</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <table className="w-full">
          <thead className="bg-slate-950/50">
            <tr>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Requester</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Target Employee</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Details</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
              <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {isLoading ? (
              <tr><td colSpan={5} className="p-4"><Skeleton className="h-10 w-full" /></td></tr>
            ) : filteredSwaps.length === 0 ? (
              <tr><td colSpan={5} className="p-8"><EmptyState icon={<Repeat size={24} />} title="No requests found" description="" /></td></tr>
            ) : filteredSwaps.map((item: any) => (
              <tr key={item.id} className="hover:bg-slate-800/50">
                <td className="px-4 py-3 text-sm text-slate-300">{item.requester?.firstName} {item.requester?.lastName}</td>
                <td className="px-4 py-3 text-sm text-slate-300">{item.targetEmployee?.firstName} {item.targetEmployee?.lastName}</td>
                <td className="px-4 py-3 text-sm text-slate-300">
                  Req Roster: {item.requesterRosterId}<br/>
                  Target Roster: {item.targetRosterId}
                </td>
                <td className="px-4 py-3 text-sm">{getStatusBadge(item.status)}</td>
                <td className="px-4 py-3 text-sm text-right flex justify-end gap-2">
                  {item.status === 'PENDING' && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => respondMutation.mutate({ id: item.id, accept: true })} title="Target Accept">
                        <CheckCircle size={16} className="text-blue-400" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => respondMutation.mutate({ id: item.id, accept: false })} title="Target Reject">
                        <XCircle size={16} className="text-red-400" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(item.id)} title="Cancel">
                        <AlertCircle size={16} className="text-slate-400" />
                      </Button>
                    </>
                  )}
                  {item.status === 'TARGET_ACCEPTED' && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => approveMutation.mutate(item.id)} title="Supervisor Approve">
                        <CheckCircle size={16} className="text-emerald-400" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(item.id)} title="Cancel">
                        <AlertCircle size={16} className="text-slate-400" />
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isNewModalOpen} onClose={() => setIsNewModalOpen(false)} title="New Swap Request">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(newSwap); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Requester Employee</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newSwap.requesterId} onChange={e => setNewSwap({...newSwap, requesterId: e.target.value})} required>
              <option value="">Select Employee</option>
              {employees.map((emp: any) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Target Employee</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newSwap.targetEmployeeId} onChange={e => setNewSwap({...newSwap, targetEmployeeId: e.target.value})} required>
              <option value="">Select Employee</option>
              {employees.map((emp: any) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Requester Roster ID</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newSwap.requesterRosterId} onChange={e => setNewSwap({...newSwap, requesterRosterId: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Target Roster ID</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newSwap.targetRosterId} onChange={e => setNewSwap({...newSwap, targetRosterId: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Reason</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newSwap.reason} onChange={e => setNewSwap({...newSwap, reason: e.target.value})} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsNewModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
