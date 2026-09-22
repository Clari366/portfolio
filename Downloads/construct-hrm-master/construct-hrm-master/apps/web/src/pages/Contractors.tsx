import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Building2, Search, Plus, Eye, CheckCircle2, AlertCircle, Phone, Mail, HardHat, FileText } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Contractors() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'contractors' | 'trades'>('contractors');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  
  // Modals & Drawers
  const [isAddContractorOpen, setIsAddContractorOpen] = useState(false);
  const [isAddTradeOpen, setIsAddTradeOpen] = useState(false);
  const [selectedContractor, setSelectedContractor] = useState<any | null>(null);

  // Forms
  const [contractorForm, setContractorForm] = useState({
    name: '', contactPerson: '', phone: '', email: '', panNumber: '', gstNumber: ''
  });
  const [tradeForm, setTradeForm] = useState({
    name: '', description: ''
  });

  // Queries
  const { data: contractors = [], isLoading: isLoadingContractors } = useQuery({
    queryKey: ['contractors'],
    queryFn: () => apiClient<any[]>('/contractors')
  });

  const { data: trades = [], isLoading: isLoadingTrades } = useQuery({
    queryKey: ['trades'],
    queryFn: () => apiClient<any[]>('/contractors/trades')
  });

  // Fetch details for selected contractor
  const { data: contractorDetails } = useQuery({
    queryKey: ['contractors', selectedContractor?.id],
    queryFn: () => apiClient<any>(`/contractors/${selectedContractor.id}`),
    enabled: !!selectedContractor?.id
  });

  // Mutations
  const addContractorMutation = useMutation({
    mutationFn: (data: typeof contractorForm) => apiClient('/contractors', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contractors'] });
      setIsAddContractorOpen(false);
      setContractorForm({ name: '', contactPerson: '', phone: '', email: '', panNumber: '', gstNumber: '' });
    }
  });

  const addTradeMutation = useMutation({
    mutationFn: (data: typeof tradeForm) => apiClient('/contractors/trades', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trades'] });
      setIsAddTradeOpen(false);
      setTradeForm({ name: '', description: '' });
    }
  });

  const updateContractorStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string, status: string }) => 
      apiClient(`/contractors/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contractors'] });
    }
  });

  // Filtering
  const filteredContractors = contractors.filter((c: any) => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.contactPerson?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: contractors.length,
    active: contractors.filter((c: any) => c.status === 'ACTIVE').length,
    onHold: contractors.filter((c: any) => c.status === 'ON_HOLD').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Contractors & Trades</h1>
        <div className="flex gap-2">
          {activeTab === 'contractors' ? (
            <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsAddContractorOpen(true)}>
              Add Contractor
            </Button>
          ) : (
            <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsAddTradeOpen(true)}>
              Add Trade
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-slate-800">
        <button
          className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'contractors' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
          onClick={() => setActiveTab('contractors')}
        >
          Contractors
        </button>
        <button
          className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'trades' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
          onClick={() => setActiveTab('trades')}
        >
          Trades
        </button>
      </div>

      {activeTab === 'contractors' && (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">Total Contractors</p>
                <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
              </div>
              <div className="p-3 bg-blue-500/10 rounded-lg text-blue-400"><Building2 size={24} /></div>
            </div>
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">Active</p>
                <p className="text-2xl font-bold text-white mt-1">{stats.active}</p>
              </div>
              <div className="p-3 bg-emerald-500/10 rounded-lg text-emerald-400"><CheckCircle2 size={24} /></div>
            </div>
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">On Hold</p>
                <p className="text-2xl font-bold text-white mt-1">{stats.onHold}</p>
              </div>
              <div className="p-3 bg-amber-500/10 rounded-lg text-amber-400"><AlertCircle size={24} /></div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search contractors..."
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
              <option value="INACTIVE">Inactive</option>
              <option value="ON_HOLD">On Hold</option>
            </select>
          </div>

          {/* Table */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Name</th>
                    <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Contact Person</th>
                    <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Contact Info</th>
                    <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
                    <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Trades</th>
                    <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {isLoadingContractors ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <tr key={i}>
                        <td colSpan={6} className="px-4 py-3"><Skeleton className="h-10 w-full rounded" /></td>
                      </tr>
                    ))
                  ) : filteredContractors.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8">
                        <EmptyState icon={<Building2 size={24} />} title="No Contractors Found" description="Add a new contractor to get started." />
                      </td>
                    </tr>
                  ) : (
                    filteredContractors.map((c: any) => (
                      <tr key={c.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="px-4 py-3 text-sm text-white font-medium">{c.name}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{c.contactPerson}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">
                          <div className="flex flex-col gap-1 text-xs">
                            <span className="flex items-center gap-1"><Phone size={12} className="text-slate-400"/> {c.phone}</span>
                            <span className="flex items-center gap-1"><Mail size={12} className="text-slate-400"/> {c.email}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Badge variant={c.status === 'ACTIVE' ? 'success' : c.status === 'ON_HOLD' ? 'warning' : 'neutral'} size="sm">
                            {c.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-300">{c.tradeCount || 0}</td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedContractor(c)}>
                            <Eye size={16} className="text-slate-400 hover:text-white" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'trades' && (
        <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Trade Name</th>
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {isLoadingTrades ? (
                  <tr><td colSpan={2} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                ) : trades.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="p-8">
                      <EmptyState icon={<HardHat size={24} />} title="No Trades Found" description="Add trades to categorize contractors and workers." />
                    </td>
                  </tr>
                ) : (
                  trades.map((t: any) => (
                    <tr key={t.id} className="hover:bg-slate-800/50">
                      <td className="px-4 py-3 text-sm text-white font-medium">{t.name}</td>
                      <td className="px-4 py-3 text-sm text-slate-300">{t.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Contractor Modal */}
      <Modal isOpen={isAddContractorOpen} onClose={() => setIsAddContractorOpen(false)} title="Add New Contractor">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); addContractorMutation.mutate(contractorForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Company Name</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.name} onChange={e => setContractorForm({...contractorForm, name: e.target.value})} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Contact Person</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.contactPerson} onChange={e => setContractorForm({...contractorForm, contactPerson: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Phone</label>
              <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.phone} onChange={e => setContractorForm({...contractorForm, phone: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Email</label>
              <input type="email" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.email} onChange={e => setContractorForm({...contractorForm, email: e.target.value})} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">PAN Number</label>
              <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.panNumber} onChange={e => setContractorForm({...contractorForm, panNumber: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">GST Number</label>
              <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={contractorForm.gstNumber} onChange={e => setContractorForm({...contractorForm, gstNumber: e.target.value})} />
            </div>
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={addContractorMutation.isPending}>Save Contractor</Button>
          </div>
        </form>
      </Modal>

      {/* Add Trade Modal */}
      <Modal isOpen={isAddTradeOpen} onClose={() => setIsAddTradeOpen(false)} title="Add New Trade">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); addTradeMutation.mutate(tradeForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Trade Name</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={tradeForm.name} onChange={e => setTradeForm({...tradeForm, name: e.target.value})} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Description</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 h-24 resize-none" value={tradeForm.description} onChange={e => setTradeForm({...tradeForm, description: e.target.value})} />
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={addTradeMutation.isPending}>Save Trade</Button>
          </div>
        </form>
      </Modal>

      {/* Contractor Details Drawer */}
      <Drawer
        isOpen={!!selectedContractor}
        onClose={() => setSelectedContractor(null)}
        title={selectedContractor?.name || 'Contractor Details'}
        subtitle={`Contact: ${selectedContractor?.contactPerson}`}
      >
        {selectedContractor && (
          <div className="space-y-6">
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => updateContractorStatusMutation.mutate({ id: selectedContractor.id, status: selectedContractor.status === 'ACTIVE' ? 'ON_HOLD' : 'ACTIVE' })}
              >
                Toggle Status
              </Button>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
              <h4 className="text-sm font-semibold text-white flex items-center gap-2"><FileText size={16}/> Registration Details</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-slate-400 block text-xs">PAN</span><span className="text-slate-200">{selectedContractor.panNumber || 'N/A'}</span></div>
                <div><span className="text-slate-400 block text-xs">GST</span><span className="text-slate-200">{selectedContractor.gstNumber || 'N/A'}</span></div>
              </div>
            </div>
            
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
              <h4 className="text-sm font-semibold text-white">Assigned Employees</h4>
              {contractorDetails?.employees?.length ? (
                <ul className="space-y-2">
                  {contractorDetails.employees.map((emp: any) => (
                    <li key={emp.id} className="text-sm text-slate-300 bg-slate-800 p-2 rounded">{emp.firstName} {emp.lastName} ({emp.code})</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">No employees currently assigned.</p>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
              <h4 className="text-sm font-semibold text-white">Projects</h4>
              {contractorDetails?.projects?.length ? (
                <ul className="space-y-2">
                  {contractorDetails.projects.map((proj: any) => (
                    <li key={proj.id} className="text-sm text-slate-300 bg-slate-800 p-2 rounded">{proj.name}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">No projects currently assigned.</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
