import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { BookOpen, AlertTriangle, CheckCircle, Clock, XCircle, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Training() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'assignments' | 'overdue'>('assignments');
  
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ employeeId: '', trainingId: '', dueDate: '', notes: '' });
  
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({ trainingId: '', employeeIds: [] as string[], dueDate: '' });

  // Data fetching
  const { data: assignments = [], isLoading: loadingAssignments } = useQuery({
    queryKey: ['training-assignments'],
    queryFn: () => apiClient<any[]>('/training/assignments')
  });

  const { data: overdue = [] } = useQuery({
    queryKey: ['training-overdue'],
    queryFn: () => apiClient<any[]>('/training/overdue')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });
  
  // Stats
  const totalAssigned = assignments.length;
  const inProgress = assignments.filter((a: any) => a.status === 'IN_PROGRESS').length;
  const completed = assignments.filter((a: any) => a.status === 'COMPLETED').length;
  const totalOverdue = overdue.length;

  // Mutations
  const assignMutation = useMutation({
    mutationFn: (data: any) => apiClient('/training/assign', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-assignments'] });
      setIsAssignModalOpen(false);
    }
  });

  const bulkAssignMutation = useMutation({
    mutationFn: (data: any) => apiClient('/training/bulk-assign', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-assignments'] });
      setIsBulkModalOpen(false);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string, status: string }) => 
      apiClient(`/training/assignments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['training-overdue'] });
    }
  });

  const checkOverdueMutation = useMutation({
    mutationFn: () => apiClient('/training/check-overdue', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['training-overdue'] })
  });

  const handleStatusUpdate = (id: string, status: string) => {
    statusMutation.mutate({ id, status });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED': return <Badge className="bg-emerald-500/10 text-emerald-400">Completed</Badge>;
      case 'IN_PROGRESS': return <Badge className="bg-blue-500/10 text-blue-400">In Progress</Badge>;
      case 'WAIVED': return <Badge className="bg-slate-500/10 text-slate-400">Waived</Badge>;
      case 'OVERDUE': return <Badge className="bg-red-500/10 text-red-400">Overdue</Badge>;
      default: return <Badge className="bg-slate-500/10 text-slate-400">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Training Management</h1>
        <div className="flex gap-2">
          <Button onClick={() => checkOverdueMutation.mutate()} variant="outline" leftIcon={<AlertTriangle size={16} />}>Check Overdue</Button>
          <Button onClick={() => setIsBulkModalOpen(true)} variant="outline" leftIcon={<Users size={16} />}>Bulk Assign</Button>
          <Button onClick={() => setIsAssignModalOpen(true)} variant="primary" leftIcon={<BookOpen size={16} />}>Assign Training</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Total Assigned</p>
            <p className="text-2xl font-bold text-white">{totalAssigned}</p>
          </div>
          <BookOpen className="text-blue-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">In Progress</p>
            <p className="text-2xl font-bold text-white">{inProgress}</p>
          </div>
          <Clock className="text-amber-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Completed</p>
            <p className="text-2xl font-bold text-white">{completed}</p>
          </div>
          <CheckCircle className="text-emerald-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Overdue</p>
            <p className="text-2xl font-bold text-white">{totalOverdue}</p>
          </div>
          <AlertTriangle className="text-red-400" size={32} />
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="border-b border-slate-800 flex">
          <button 
            className={`px-6 py-3 text-sm font-medium border-b-2 ${activeTab === 'assignments' ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('assignments')}
          >
            All Assignments
          </button>
          <button 
            className={`px-6 py-3 text-sm font-medium border-b-2 ${activeTab === 'overdue' ? 'border-red-500 text-red-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('overdue')}
          >
            Overdue ({totalOverdue})
          </button>
        </div>

        <div className="p-0">
          <table className="w-full">
            <thead className="bg-slate-950/50">
              <tr>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Employee</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Training</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Assigned By</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Due Date</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
                <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loadingAssignments && activeTab === 'assignments' ? (
                <tr><td colSpan={6} className="p-4"><Skeleton className="h-10 w-full" /></td></tr>
              ) : (activeTab === 'assignments' ? assignments : overdue).length === 0 ? (
                <tr><td colSpan={6} className="p-8"><EmptyState icon={<BookOpen size={24} />} title="No data found" description="" /></td></tr>
              ) : (activeTab === 'assignments' ? assignments : overdue).map((item: any) => (
                <tr key={item.id} className="hover:bg-slate-800/50">
                  <td className="px-4 py-3 text-sm text-slate-300">{item.employee?.firstName} {item.employee?.lastName}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{item.training?.name || item.trainingName}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{item.assignedBy?.firstName || 'System'}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{new Date(item.dueDate).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-sm">{getStatusBadge(item.status)}</td>
                  <td className="px-4 py-3 text-sm text-right flex justify-end gap-2">
                    {item.status !== 'COMPLETED' && (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => handleStatusUpdate(item.id, 'IN_PROGRESS')} title="In Progress">
                          <Clock size={16} className="text-blue-400" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleStatusUpdate(item.id, 'COMPLETED')} title="Complete">
                          <CheckCircle size={16} className="text-emerald-400" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleStatusUpdate(item.id, 'WAIVED')} title="Waive">
                          <XCircle size={16} className="text-slate-400" />
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isAssignModalOpen} onClose={() => setIsAssignModalOpen(false)} title="Assign Training">
        <form onSubmit={(e) => { e.preventDefault(); assignMutation.mutate(assignForm); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Employee</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={assignForm.employeeId} onChange={e => setAssignForm({...assignForm, employeeId: e.target.value})} required>
              <option value="">Select Employee</option>
              {employees.map((emp: any) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Training ID/Name</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={assignForm.trainingId} onChange={e => setAssignForm({...assignForm, trainingId: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Due Date</label>
            <input type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={assignForm.dueDate} onChange={e => setAssignForm({...assignForm, dueDate: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Notes</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={assignForm.notes} onChange={e => setAssignForm({...assignForm, notes: e.target.value})} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsAssignModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Assign</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isBulkModalOpen} onClose={() => setIsBulkModalOpen(false)} title="Bulk Assign Training">
        <form onSubmit={(e) => { e.preventDefault(); bulkAssignMutation.mutate(bulkForm); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Training ID/Name</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={bulkForm.trainingId} onChange={e => setBulkForm({...bulkForm, trainingId: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Employee IDs (comma separated)</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              onChange={e => setBulkForm({...bulkForm, employeeIds: e.target.value.split(',').map(s => s.trim())})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Due Date</label>
            <input type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={bulkForm.dueDate} onChange={e => setBulkForm({...bulkForm, dueDate: e.target.value})} required />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsBulkModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Bulk Assign</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
