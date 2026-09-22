import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Award, ShieldAlert, AlertTriangle, Search, Plus, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Certifications() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Form State
  const [addForm, setAddForm] = useState({
    employeeId: '', name: '', issuingBody: '', certNumber: '', issueDate: '', expiryDate: ''
  });

  // Queries
  const { data: certifications = [], isLoading: isLoadingCerts } = useQuery({
    queryKey: ['certifications'],
    queryFn: () => apiClient<any[]>('/certifications')
  });

  const { data: expiringCerts = [] } = useQuery({
    queryKey: ['certifications', 'expiring'],
    queryFn: () => apiClient<any[]>('/certifications/expiring?days=30')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  // Mutations
  const addMutation = useMutation({
    mutationFn: (data: typeof addForm) => apiClient('/certifications', { 
      method: 'POST', 
      body: JSON.stringify(data) 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certifications'] });
      setIsAddOpen(false);
      setAddForm({ employeeId: '', name: '', issuingBody: '', certNumber: '', issueDate: '', expiryDate: '' });
    }
  });

  const checkExpiredMutation = useMutation({
    mutationFn: () => apiClient('/certifications/check-expired', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certifications'] });
    }
  });

  // Filtering
  const filteredCerts = certifications.filter((c: any) => {
    const empName = `${c.employee?.firstName || ''} ${c.employee?.lastName || ''}`.toLowerCase();
    const matchesSearch = empName.includes(searchTerm.toLowerCase()) || 
                          c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.certNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: certifications.length,
    active: certifications.filter((c: any) => c.status === 'ACTIVE').length,
    expiringSoon: expiringCerts.length,
    expired: certifications.filter((c: any) => c.status === 'EXPIRED').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Certifications & Training</h1>
          <p className="text-sm text-slate-400 mt-1">Manage employee compliance and skills verification</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            leftIcon={<RefreshCw size={16} />} 
            onClick={() => checkExpiredMutation.mutate()} 
            isLoading={checkExpiredMutation.isPending}
          >
            Check Expirations
          </Button>
          <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsAddOpen(true)}>
            Add Certification
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Total Records</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
          </div>
          <div className="p-3 bg-blue-500/10 rounded-lg text-blue-400"><Award size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Active Valid</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.active}</p>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-lg text-emerald-400"><CheckCircle2 size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Expiring &lt;30d</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.expiringSoon}</p>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-lg text-amber-400"><AlertTriangle size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Expired</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.expired}</p>
          </div>
          <div className="p-3 bg-red-500/10 rounded-lg text-red-400"><XCircle size={24} /></div>
        </div>
      </div>

      {/* Expiring Soon Alert Area */}
      {expiringCerts.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex gap-4">
          <div className="mt-1 text-amber-500"><ShieldAlert size={24} /></div>
          <div className="flex-1">
            <h3 className="text-amber-500 font-semibold mb-2">Action Required: {expiringCerts.length} Certifications Expiring Soon</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {expiringCerts.slice(0, 3).map((c: any) => (
                <div key={c.id} className="bg-slate-900 border border-amber-500/20 p-3 rounded-lg flex justify-between items-center">
                  <div>
                    <p className="text-sm text-white font-medium">{c.employee?.firstName} {c.employee?.lastName}</p>
                    <p className="text-xs text-slate-400 truncate max-w-[150px]">{c.name}</p>
                  </div>
                  <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-1 rounded">
                    Exp: {new Date(c.expiryDate).toLocaleDateString()}
                  </span>
                </div>
              ))}
              {expiringCerts.length > 3 && (
                <div className="flex items-center justify-center p-3 text-sm text-amber-400/80 font-medium">
                  +{expiringCerts.length - 3} more
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search employee, cert name or number..."
            className="w-full pl-10 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="EXPIRED">Expired</option>
          <option value="RENEWAL_PENDING">Renewal Pending</option>
        </select>
      </div>

      {/* Main Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Employee</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Certification</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Cert Number</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Issue Date</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Expiry Date</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {isLoadingCerts ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                ))
              ) : filteredCerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState icon={<Award size={24} />} title="No Certifications Found" description="Record employee training and certifications to track compliance." />
                  </td>
                </tr>
              ) : (
                filteredCerts.map((cert: any) => (
                  <tr key={cert.id} className="hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-white">{cert.employee?.firstName} {cert.employee?.lastName}</span>
                        <span className="text-xs text-slate-500 font-mono">{cert.employee?.code || 'No ID'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="text-sm text-slate-300 font-medium">{cert.name}</span>
                        <span className="text-xs text-slate-500">{cert.issuingBody}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-400 font-mono">{cert.certNumber || '-'}</td>
                    <td className="px-4 py-3 text-sm text-slate-400">{cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : '-'}</td>
                    <td className="px-4 py-3 text-sm text-slate-400">{cert.expiryDate ? new Date(cert.expiryDate).toLocaleDateString() : 'Lifetime'}</td>
                    <td className="px-4 py-3">
                      <Badge 
                        variant={cert.status === 'ACTIVE' ? 'success' : cert.status === 'EXPIRED' ? 'danger' : 'warning'} 
                        size="sm"
                      >
                        {cert.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Certification Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add Certification">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); addMutation.mutate(addForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Employee</label>
            <select required className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.employeeId} onChange={e => setAddForm({...addForm, employeeId: e.target.value})}>
              <option value="">Select Employee...</option>
              {employees.map((emp: any) => (
                <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Certification Name</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.name} onChange={e => setAddForm({...addForm, name: e.target.value})} placeholder="e.g. Scaffolding Safety" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Issuing Body</label>
              <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.issuingBody} onChange={e => setAddForm({...addForm, issuingBody: e.target.value})} placeholder="e.g. OSHA" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Certificate Number</label>
              <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.certNumber} onChange={e => setAddForm({...addForm, certNumber: e.target.value})} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Issue Date</label>
              <input type="date" required className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.issueDate} onChange={e => setAddForm({...addForm, issueDate: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Expiry Date (Optional)</label>
              <input type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.expiryDate} onChange={e => setAddForm({...addForm, expiryDate: e.target.value})} />
            </div>
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={addMutation.isPending}>Save Certification</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
