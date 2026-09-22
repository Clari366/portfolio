import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Package, ShieldAlert, Truck, Wrench, Search, Plus, UserCheck, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Assets() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', serialNumber: '', type: 'PPE', purchaseDate: '', cost: '' });
  
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<any | null>(null);
  const [assignForm, setAssignForm] = useState({ employeeId: '', assignedDate: new Date().toISOString().split('T')[0], notes: '' });

  // Queries
  const { data: assets = [], isLoading: isLoadingAssets } = useQuery({
    queryKey: ['assets'],
    queryFn: () => apiClient<any[]>('/assets')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  // Mutations
  const addAssetMutation = useMutation({
    mutationFn: (data: typeof addForm) => apiClient('/assets', { 
      method: 'POST', 
      body: JSON.stringify({ ...data, cost: Number(data.cost) }) 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setIsAddOpen(false);
      setAddForm({ name: '', serialNumber: '', type: 'PPE', purchaseDate: '', cost: '' });
    }
  });

  const assignMutation = useMutation({
    mutationFn: (data: typeof assignForm) => apiClient(`/assets/${selectedAsset?.id}/assign`, { 
      method: 'POST', 
      body: JSON.stringify(data) 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setIsAssignOpen(false);
      setAssignForm({ employeeId: '', assignedDate: new Date().toISOString().split('T')[0], notes: '' });
    }
  });

  const returnMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/assets/${id}/return`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assets'] })
  });

  // Filters
  const filteredAssets = assets.filter((a: any) => {
    const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          a.serialNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === 'ALL' || a.type === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const stats = {
    total: assets.length,
    assigned: assets.filter((a: any) => a.status === 'ASSIGNED').length,
    available: assets.filter((a: any) => a.status === 'AVAILABLE').length,
    underRepair: assets.filter((a: any) => a.status === 'MAINTENANCE').length,
  };

  const getTypeIcon = (type: string) => {
    switch(type) {
      case 'PPE': return <ShieldAlert size={16} className="text-amber-500" />;
      case 'VEHICLE': return <Truck size={16} className="text-blue-500" />;
      case 'TOOL': return <Wrench size={16} className="text-slate-500" />;
      case 'EQUIPMENT': return <Package size={16} className="text-emerald-500" />;
      default: return <Package size={16} className="text-slate-500" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Asset & Equipment Management</h1>
        <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsAddOpen(true)}>
          Add Asset
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Total Assets</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
          </div>
          <div className="p-3 bg-blue-500/10 rounded-lg text-blue-400"><Package size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Available</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.available}</p>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-lg text-emerald-400"><CheckCircle2 size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Assigned</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.assigned}</p>
          </div>
          <div className="p-3 bg-purple-500/10 rounded-lg text-purple-400"><UserCheck size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Maintenance</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.underRepair}</p>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-lg text-amber-400"><AlertTriangle size={24} /></div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search by name or serial number..."
            className="w-full pl-10 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none w-40"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="ALL">All Types</option>
          <option value="PPE">PPE</option>
          <option value="TOOL">Tools</option>
          <option value="EQUIPMENT">Equipment</option>
          <option value="VEHICLE">Vehicles</option>
        </select>
        <select
          className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Status</option>
          <option value="AVAILABLE">Available</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="RETIRED">Retired</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Asset Details</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Type</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Assigned To</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Condition</th>
                <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {isLoadingAssets ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-4 py-3"><Skeleton className="h-12 w-full rounded" /></td></tr>
                ))
              ) : filteredAssets.length === 0 ? (
                <tr><td colSpan={6} className="p-8"><EmptyState icon={<Package size={24} />} title="No Assets Found" description="Add your first asset to the inventory." /></td></tr>
              ) : (
                filteredAssets.map((asset: any) => (
                  <tr key={asset.id} className="hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-white">{asset.name}</span>
                        <span className="text-xs text-slate-500 font-mono">SN: {asset.serialNumber || 'N/A'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {getTypeIcon(asset.type)}
                        <span className="text-sm text-slate-300">{asset.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={asset.status === 'AVAILABLE' ? 'success' : asset.status === 'ASSIGNED' ? 'info' : asset.status === 'MAINTENANCE' ? 'warning' : 'neutral'} size="sm">
                        {asset.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {asset.status === 'ASSIGNED' && asset.assignedTo ? (
                        <div className="flex flex-col">
                          <span className="text-sm text-slate-300">{asset.assignedTo.firstName} {asset.assignedTo.lastName}</span>
                          <span className="text-xs text-slate-500">Since: {new Date(asset.assignments?.[0]?.assignedDate || Date.now()).toLocaleDateString()}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${asset.condition === 'NEW' || asset.condition === 'GOOD' ? 'bg-emerald-500/10 text-emerald-400' : asset.condition === 'FAIR' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'}`}>
                        {asset.condition || 'GOOD'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {asset.status === 'AVAILABLE' ? (
                        <Button variant="ghost" size="sm" onClick={() => { setSelectedAsset(asset); setIsAssignOpen(true); }} className="text-blue-400 hover:text-blue-300">
                          <UserCheck size={16} className="mr-1"/> Assign
                        </Button>
                      ) : asset.status === 'ASSIGNED' ? (
                        <Button variant="ghost" size="sm" onClick={() => returnMutation.mutate(asset.id)} isLoading={returnMutation.isPending} className="text-amber-400 hover:text-amber-300">
                          <RotateCcw size={16} className="mr-1"/> Return
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Asset Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add New Asset">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); addAssetMutation.mutate(addForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Asset Name</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.name} onChange={e => setAddForm({...addForm, name: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Serial Number</label>
              <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.serialNumber} onChange={e => setAddForm({...addForm, serialNumber: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Asset Type</label>
              <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.type} onChange={e => setAddForm({...addForm, type: e.target.value})}>
                <option value="PPE">PPE</option>
                <option value="TOOL">Tool</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="VEHICLE">Vehicle</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Purchase Date</label>
              <input type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.purchaseDate} onChange={e => setAddForm({...addForm, purchaseDate: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Cost (₹)</label>
              <input type="number" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={addForm.cost} onChange={e => setAddForm({...addForm, cost: e.target.value})} />
            </div>
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={addAssetMutation.isPending}>Save Asset</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Modal */}
      <Modal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title={`Assign ${selectedAsset?.name}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); assignMutation.mutate(assignForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Employee</label>
            <select required className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={assignForm.employeeId} onChange={e => setAssignForm({...assignForm, employeeId: e.target.value})}>
              <option value="">Select Employee...</option>
              {employees.map((emp: any) => (
                <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Assign Date</label>
            <input required type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={assignForm.assignedDate} onChange={e => setAssignForm({...assignForm, assignedDate: e.target.value})} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Notes</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 h-20 resize-none" value={assignForm.notes} onChange={e => setAssignForm({...assignForm, notes: e.target.value})} />
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={assignMutation.isPending}>Assign Asset</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
