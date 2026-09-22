import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Calendar, Plus, FileText, CheckCircle, Clock } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function MusterRoll() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState('');
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    siteId: '',
    data: '{}'
  });

  const { data: musters = [], isLoading } = useQuery({
    queryKey: ['musters'],
    queryFn: () => apiClient<any[]>('/muster')
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => apiClient('/muster', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['musters'] });
      setIsCreateModalOpen(false);
    }
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/muster/${id}/submit`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['musters'] })
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/muster/${id}/approve`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['musters'] })
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      date: formData.date,
      siteId: formData.siteId,
      data: JSON.parse(formData.data || '{}')
    });
  };

  const filteredMusters = musters.filter((m: any) => {
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    if (dateRange && !m.date.startsWith(dateRange)) return false;
    return true;
  });

  const stats = {
    today: musters.filter((m: any) => m.date.startsWith(new Date().toISOString().split('T')[0])).length,
    draft: musters.filter((m: any) => m.status === 'DRAFT').length,
    submitted: musters.filter((m: any) => m.status === 'SUBMITTED').length,
    approved: musters.filter((m: any) => m.status === 'APPROVED').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Muster Rolls</h1>
        <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsCreateModalOpen(true)}>
          Create Muster
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg"><Calendar size={24} /></div>
          <div><p className="text-sm text-slate-400">Today's Musters</p><p className="text-2xl font-bold text-white">{stats.today}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-lg"><Clock size={24} /></div>
          <div><p className="text-sm text-slate-400">Drafts</p><p className="text-2xl font-bold text-white">{stats.draft}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-lg"><FileText size={24} /></div>
          <div><p className="text-sm text-slate-400">Submitted</p><p className="text-2xl font-bold text-white">{stats.submitted}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg"><CheckCircle size={24} /></div>
          <div><p className="text-sm text-slate-400">Approved</p><p className="text-2xl font-bold text-white">{stats.approved}</p></div>
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex flex-col sm:flex-row gap-4 justify-between">
        <div className="flex gap-4 w-full sm:w-auto">
          <select
            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
          </select>
          <input
            type="date"
            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800/50">
              <tr>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Date</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Site ID</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Attendance</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Status</th>
                <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-8 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredMusters.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    <EmptyState icon={<FileText size={24} />} title="No Muster Rolls" description="No muster rolls found for the selected criteria." />
                  </td>
                </tr>
              ) : (
                filteredMusters.map((m: any) => (
                  <tr key={m.id} className="hover:bg-slate-800/50">
                    <td className="px-6 py-4 text-sm text-slate-300">{new Date(m.date).toLocaleDateString()}</td>
                    <td className="px-6 py-4 text-sm text-slate-300 font-mono">{m.siteId}</td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      <div className="flex gap-2 text-xs">
                        <span className="text-emerald-400">{m.totalPresent || 0} P</span>
                        <span className="text-red-400">{m.totalAbsent || 0} A</span>
                        <span className="text-amber-400">{m.totalLate || 0} L</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={m.status === 'APPROVED' ? 'success' : m.status === 'SUBMITTED' ? 'info' : 'warning'}>
                        {m.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {m.status === 'DRAFT' && (
                          <Button size="sm" variant="outline" onClick={() => submitMutation.mutate(m.id)}>Submit</Button>
                        )}
                        {m.status === 'SUBMITTED' && (
                          <Button size="sm" variant="primary" onClick={() => approveMutation.mutate(m.id)}>Approve</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Muster Roll"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Site ID</label>
            <input
              type="text"
              required
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={formData.siteId}
              onChange={(e) => setFormData({ ...formData, siteId: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Attendance Data (JSON)</label>
            <textarea
              required
              rows={4}
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={formData.data}
              onChange={(e) => setFormData({ ...formData, data: e.target.value })}
            />
          </div>
          <div className="flex justify-end pt-4">
            <Button type="submit" variant="primary">Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
