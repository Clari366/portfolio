import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { IndianRupee, Plus, FileText, CheckCircle, Calculator, ChevronRight, LayoutList, UserCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Salary() {
  const queryClient = useQueryClient();
  const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);
  
  const [isCreateStructureOpen, setIsCreateStructureOpen] = useState(false);
  const [structureForm, setStructureForm] = useState({
    name: '',
    description: '',
    isDefault: false
  });

  const [isAddComponentOpen, setIsAddComponentOpen] = useState(false);
  const [componentForm, setComponentForm] = useState({
    name: '',
    type: 'EARNING',
    calculation: 'FIXED',
    value: 0,
    isTaxable: true
  });

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    employeeId: '',
    structureId: ''
  });

  const { data: structures = [], isLoading: isLoadingStructures } = useQuery({
    queryKey: ['salary-structures'],
    queryFn: () => apiClient<any[]>('/salary/structures')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-for-salary'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  const { data: selectedStructure, isLoading: isLoadingStructureDetail } = useQuery({
    queryKey: ['salary-structures', selectedStructureId],
    queryFn: () => apiClient<any>(`/salary/structures/${selectedStructureId}`),
    enabled: !!selectedStructureId
  });

  const assignMutation = useMutation({
    mutationFn: (payload: { employeeId: string; structureId: string }) =>
      apiClient('/salary/assign', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees-for-salary'] });
      queryClient.invalidateQueries({ queryKey: ['salary-structures'] });
      setIsAssignModalOpen(false);
      setAssignForm({ employeeId: '', structureId: '' });
    }
  });

  const createStructureMutation = useMutation({
    mutationFn: (payload: any) => apiClient('/salary/structures', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salary-structures'] });
      setIsCreateStructureOpen(false);
      setStructureForm({ name: '', description: '', isDefault: false });
    }
  });

  const addComponentMutation = useMutation({
    mutationFn: (payload: any) => apiClient(`/salary/structures/${selectedStructureId}/components`, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salary-structures'] });
      queryClient.invalidateQueries({ queryKey: ['salary-structures', selectedStructureId] });
      setIsAddComponentOpen(false);
      setComponentForm({ name: '', type: 'EARNING', calculation: 'FIXED', value: 0, isTaxable: true });
    }
  });

  const handleCreateStructure = (e: React.FormEvent) => {
    e.preventDefault();
    createStructureMutation.mutate(structureForm);
  };

  const handleAddComponent = (e: React.FormEvent) => {
    e.preventDefault();
    addComponentMutation.mutate({
      ...componentForm,
      value: Number(componentForm.value)
    });
  };

  const defaultStructure = structures.find((s: any) => s.isDefault);
  const stats = {
    total: structures.length,
    defaultName: defaultStructure ? defaultStructure.name : 'None',
    totalComponents: structures.reduce((acc: number, s: any) => acc + (s.components?.length || s.componentCount || 0), 0)
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Salary Structures</h1>
          <p className="text-sm text-slate-400 mt-1">Manage compensation packages and payroll components.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<UserCheck size={16} />}
            onClick={() => setIsAssignModalOpen(true)}
          >
            Assign to Employee
          </Button>
          <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsCreateStructureOpen(true)}>
            New Structure
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg"><LayoutList size={24} /></div>
          <div><p className="text-sm text-slate-400">Total Structures</p><p className="text-2xl font-bold text-white">{stats.total}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-lg"><CheckCircle size={24} /></div>
          <div><p className="text-sm text-slate-400">Default Structure</p><p className="text-xl font-bold text-white truncate max-w-[150px]">{stats.defaultName}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-lg"><Calculator size={24} /></div>
          <div><p className="text-sm text-slate-400">Total Components</p><p className="text-2xl font-bold text-white">{stats.totalComponents}</p></div>
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800/50">
              <tr>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Structure Name</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Description</th>
                <th className="text-center text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Components</th>
                <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-6 py-4">Status</th>
                <th className="w-12 px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {isLoadingStructures ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-48" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-12 mx-auto" /></td>
                    <td className="px-6 py-4 text-right"><Skeleton className="h-6 w-20 ml-auto rounded-full" /></td>
                    <td className="px-6 py-4"></td>
                  </tr>
                ))
              ) : structures.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8">
                    <EmptyState icon={<IndianRupee size={24} />} title="No Salary Structures" description="Create a salary structure to define components like Basic, HRA, PF, etc." />
                  </td>
                </tr>
              ) : (
                structures.map((s: any) => (
                  <tr 
                    key={s.id} 
                    className="hover:bg-slate-800/50 cursor-pointer group"
                    onClick={() => setSelectedStructureId(s.id)}
                  >
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-white group-hover:text-blue-400 transition-colors">{s.name}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-400 truncate max-w-[250px]">{s.description}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center justify-center bg-slate-800 text-slate-300 text-xs font-medium px-2.5 py-1 rounded-full">
                        {s.components?.length || s.componentCount || 0}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {s.isDefault ? (
                        <Badge variant="success">Default</Badge>
                      ) : (
                        <Badge variant="neutral">Optional</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      <ChevronRight size={18} className="group-hover:text-white transition-colors" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Drawer
        isOpen={!!selectedStructureId}
        onClose={() => {
          setSelectedStructureId(null);
          setIsAddComponentOpen(false);
        }}
        title={selectedStructure?.name || "Loading..."}
        subtitle={selectedStructure?.description}
        width="md"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Salary Components</h3>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<UserCheck size={14} />}
                onClick={() => {
                  setAssignForm({ employeeId: '', structureId: selectedStructureId || '' });
                  setIsAssignModalOpen(true);
                }}
              >
                Assign Worker
              </Button>
              <Button size="sm" variant="primary" leftIcon={<Plus size={14} />} onClick={() => setIsAddComponentOpen(true)}>
                Add Component
              </Button>
            </div>
          </div>

          {isAddComponentOpen && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-4">
              <h4 className="text-sm font-medium text-white mb-4">New Component</h4>
              <form onSubmit={handleAddComponent} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Component Name</label>
                  <input type="text" required className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" value={componentForm.name} onChange={e => setComponentForm({...componentForm, name: e.target.value})} placeholder="e.g. Basic Pay, PF" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Type</label>
                    <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" value={componentForm.type} onChange={e => setComponentForm({...componentForm, type: e.target.value})}>
                      <option value="EARNING">Earning (+)</option>
                      <option value="DEDUCTION">Deduction (-)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Calculation</label>
                    <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" value={componentForm.calculation} onChange={e => setComponentForm({...componentForm, calculation: e.target.value})}>
                      <option value="FIXED">Fixed Amount (₹)</option>
                      <option value="PERCENTAGE">Percentage (%)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Value</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
                      {componentForm.calculation === 'FIXED' ? '₹' : '%'}
                    </span>
                    <input type="number" step="0.01" required className="w-full pl-8 pr-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" value={componentForm.value} onChange={e => setComponentForm({...componentForm, value: Number(e.target.value)})} />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" className="rounded bg-slate-800 border-slate-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900" checked={componentForm.isTaxable} onChange={e => setComponentForm({...componentForm, isTaxable: e.target.checked})} />
                  Is Taxable Component
                </label>
                <div className="flex gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setIsAddComponentOpen(false)} className="flex-1">Cancel</Button>
                  <Button type="submit" variant="primary" size="sm" className="flex-1">Save Component</Button>
                </div>
              </form>
            </div>
          )}

          {isLoadingStructureDetail ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
            </div>
          ) : selectedStructure?.components?.length > 0 ? (
            <div className="space-y-3">
              {selectedStructure.components.map((comp: any) => (
                <div key={comp.id} className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-white">{comp.name}</span>
                      {comp.isTaxable && <Badge variant="info" size="sm">Taxable</Badge>}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <Badge variant={comp.type === 'EARNING' ? 'success' : 'danger'} size="sm">
                        {comp.type}
                      </Badge>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-white">
                      {comp.calculation === 'FIXED' ? `₹${comp.value}` : `${comp.value}%`}
                    </div>
                    <div className="text-xs text-slate-400">{comp.calculation}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<FileText size={20} />} title="No Components" description="Add components to this salary structure to calculate employee pay." />
          )}
        </div>
      </Drawer>

      <Modal
        isOpen={isCreateStructureOpen}
        onClose={() => setIsCreateStructureOpen(false)}
        title="Create Salary Structure"
      >
        <form onSubmit={handleCreateStructure} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Structure Name</label>
            <input
              type="text"
              required
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={structureForm.name}
              onChange={(e) => setStructureForm({ ...structureForm, name: e.target.value })}
              placeholder="e.g. Standard Worker Package"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Description</label>
            <textarea
              rows={3}
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={structureForm.description}
              onChange={(e) => setStructureForm({ ...structureForm, description: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              className="rounded bg-slate-800 border-slate-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900"
              checked={structureForm.isDefault}
              onChange={(e) => setStructureForm({ ...structureForm, isDefault: e.target.checked })}
            />
            Set as default structure
          </label>
          <div className="flex justify-end pt-4">
            <Button type="button" variant="outline" className="mr-2" onClick={() => setIsCreateStructureOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Structure to Employee Modal */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title="Assign Salary Structure to Employee"
        description="Bind a verified compensation package to an employee profile for automated monthly payroll calculations."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (assignForm.employeeId && assignForm.structureId) {
              assignMutation.mutate(assignForm);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Select Employee / Worker *
            </label>
            <select
              required
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={assignForm.employeeId}
              onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}
            >
              <option value="">-- Choose Employee --</option>
              {employees.map((emp: any) => (
                <option key={emp.id} value={emp.id}>
                  {emp.code} - {emp.firstName} {emp.lastName} ({emp.trade || emp.designation || 'Staff'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Salary Structure *
            </label>
            <select
              required
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={assignForm.structureId}
              onChange={(e) => setAssignForm({ ...assignForm, structureId: e.target.value })}
            >
              <option value="">-- Choose Structure --</option>
              {structures.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isDefault ? '(Default)' : ''} - {s.components?.length || 0} components
                </option>
              ))}
            </select>
          </div>

          {assignForm.structureId && (
            <div className="p-3 bg-slate-800/60 border border-slate-700 rounded-lg text-xs space-y-1 text-slate-300">
              <span className="font-semibold text-white">Components in this package:</span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {(structures.find((s: any) => s.id === assignForm.structureId)?.components || []).map((c: any) => (
                  <Badge key={c.id} variant={c.type === 'EARNING' ? 'success' : 'danger'} size="sm">
                    {c.name}: {c.calculation === 'FIXED' ? `₹${c.value}` : `${c.value}%`}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAssignModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={assignMutation.isPending}
            >
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
