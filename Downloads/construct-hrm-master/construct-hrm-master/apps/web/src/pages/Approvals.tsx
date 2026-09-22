import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { CheckCircle2, XCircle, Clock, Settings, Plus, Play, FileText, Check, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Approvals() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'chains'>('pending');
  
  // Modals & State
  const [isCreateChainOpen, setIsCreateChainOpen] = useState(false);
  const [chainForm, setChainForm] = useState({ name: '', entityType: '', steps: [{ approverRole: '' }] });
  
  const [isActionOpen, setIsActionOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [actionForm, setActionForm] = useState({ action: 'APPROVE', comments: '' });

  // Queries
  const { data: pendingRequests = [], isLoading: isLoadingPending } = useQuery({
    queryKey: ['approvals', 'pending'],
    queryFn: () => apiClient<any[]>('/approvals/pending')
  });

  const { data: allRequests = [], isLoading: isLoadingAll } = useQuery({
    queryKey: ['approvals', 'all'],
    queryFn: () => apiClient<any[]>('/approvals/requests')
  });

  const { data: chains = [], isLoading: isLoadingChains } = useQuery({
    queryKey: ['approvals', 'chains'],
    queryFn: () => apiClient<any[]>('/approvals/chains')
  });

  // Mutations
  const actionMutation = useMutation({
    mutationFn: ({ id, action, comments }: { id: string, action: string, comments: string }) => 
      apiClient(`/approvals/requests/${id}/action`, { method: 'PATCH', body: JSON.stringify({ action, comments }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      setIsActionOpen(false);
      setActionForm({ action: 'APPROVE', comments: '' });
    }
  });

  const createChainMutation = useMutation({
    mutationFn: (data: typeof chainForm) => apiClient('/approvals/chains', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals', 'chains'] });
      setIsCreateChainOpen(false);
      setChainForm({ name: '', entityType: '', steps: [{ approverRole: '' }] });
    }
  });

  const seedChainsMutation = useMutation({
    mutationFn: () => apiClient('/approvals/chains/seed', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals', 'chains'] });
    }
  });

  const stats = {
    pending: pendingRequests.length,
    approvedToday: allRequests.filter((r: any) => r.status === 'APPROVED' && new Date(r.updatedAt).toDateString() === new Date().toDateString()).length,
    rejectedToday: allRequests.filter((r: any) => r.status === 'REJECTED' && new Date(r.updatedAt).toDateString() === new Date().toDateString()).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Approval Workflows</h1>
        <div className="flex gap-2">
          {activeTab === 'chains' && (
            <>
              <Button variant="outline" leftIcon={<Play size={16} />} onClick={() => seedChainsMutation.mutate()} isLoading={seedChainsMutation.isPending}>
                Seed Defaults
              </Button>
              <Button variant="primary" leftIcon={<Plus size={16} />} onClick={() => setIsCreateChainOpen(true)}>
                Create Chain
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">My Pending</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.pending}</p>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-lg text-amber-400"><Clock size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Approved Today</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.approvedToday}</p>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-lg text-emerald-400"><CheckCircle2 size={24} /></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">Rejected Today</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.rejectedToday}</p>
          </div>
          <div className="p-3 bg-red-500/10 rounded-lg text-red-400"><XCircle size={24} /></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-slate-800">
        <button
          className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'pending' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
          onClick={() => setActiveTab('pending')}
        >
          My Queue
        </button>
        <button
          className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'all' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
          onClick={() => setActiveTab('all')}
        >
          All Requests
        </button>
        <button
          className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'chains' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
          onClick={() => setActiveTab('chains')}
        >
          Chains Config
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'pending' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {isLoadingPending ? (
            Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)
          ) : pendingRequests.length === 0 ? (
            <div className="col-span-2">
              <EmptyState icon={<CheckCircle2 size={24} />} title="All Caught Up!" description="You have no pending approval requests in your queue." />
            </div>
          ) : (
            pendingRequests.map((req: any) => (
              <div key={req.id} className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex flex-col justify-between h-full">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <Badge variant="warning" size="sm">Pending</Badge>
                    <span className="text-xs text-slate-400">{new Date(req.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-1">{req.entityType}</h3>
                  <p className="text-sm text-slate-400 mb-2">Requester: {req.requester?.name || 'System'}</p>
                  <p className="text-xs text-slate-500 mb-4">Current Step: {req.currentStep} (Order {req.currentStepOrder})</p>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-slate-800">
                  <Button 
                    variant="outline" 
                    className="flex-1 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-400/10 border-emerald-400/20"
                    onClick={() => { setSelectedRequest(req); setActionForm({ action: 'APPROVE', comments: '' }); setIsActionOpen(true); }}
                  >
                    <Check size={16} className="mr-2"/> Approve
                  </Button>
                  <Button 
                    variant="outline" 
                    className="flex-1 text-red-400 hover:text-red-300 hover:bg-red-400/10 border-red-400/20"
                    onClick={() => { setSelectedRequest(req); setActionForm({ action: 'REJECT', comments: '' }); setIsActionOpen(true); }}
                  >
                    <X size={16} className="mr-2"/> Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'all' && (
        <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Entity Type</th>
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Reference ID</th>
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Current Step</th>
                  <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {isLoadingAll ? (
                  <tr><td colSpan={5} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                ) : allRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8"><EmptyState icon={<FileText size={24} />} title="No Requests" description="No approval requests have been made yet." /></td>
                  </tr>
                ) : (
                  allRequests.map((req: any) => (
                    <tr key={req.id} className="hover:bg-slate-800/50">
                      <td className="px-4 py-3 text-sm text-white font-medium">{req.entityType}</td>
                      <td className="px-4 py-3 text-xs text-slate-400 font-mono">{req.entityId}</td>
                      <td className="px-4 py-3 text-sm">
                        <Badge variant={req.status === 'APPROVED' ? 'success' : req.status === 'REJECTED' ? 'danger' : 'warning'} size="sm">
                          {req.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-300">{req.currentStep}</td>
                      <td className="px-4 py-3 text-sm text-slate-400">{new Date(req.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'chains' && (
        <div className="space-y-4">
          {isLoadingChains ? (
            <Skeleton className="h-32 w-full rounded-xl" />
          ) : chains.length === 0 ? (
            <EmptyState icon={<Settings size={24} />} title="No Approval Chains" description="Configure approval chains to automate your workflows." />
          ) : (
            chains.map((chain: any) => (
              <div key={chain.id} className="bg-slate-900 rounded-xl border border-slate-800 p-6">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-white">{chain.name}</h3>
                    <p className="text-sm text-slate-400">Applies to: <span className="text-slate-300 font-mono">{chain.entityType}</span></p>
                  </div>
                  <Badge variant={chain.isActive ? 'success' : 'neutral'}>{chain.isActive ? 'Active' : 'Inactive'}</Badge>
                </div>
                <div className="flex flex-wrap gap-2 items-center mt-4">
                  {chain.steps?.sort((a:any, b:any) => a.order - b.order).map((step: any, idx: number) => (
                    <div key={step.id} className="flex items-center gap-2">
                      <div className="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-500 bg-slate-900 w-5 h-5 flex items-center justify-center rounded-full">{step.order}</span>
                        <span className="text-sm text-slate-300">{step.approverRole}</span>
                      </div>
                      {idx < chain.steps.length - 1 && <span className="text-slate-600">→</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Action Modal */}
      <Modal isOpen={isActionOpen} onClose={() => setIsActionOpen(false)} title={`Confirm ${actionForm.action === 'APPROVE' ? 'Approval' : 'Rejection'}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); actionMutation.mutate({ id: selectedRequest?.id, ...actionForm }); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Comments</label>
            <textarea 
              required={actionForm.action === 'REJECT'}
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 h-24 resize-none" 
              placeholder={actionForm.action === 'REJECT' ? 'Please provide a reason for rejection (required)...' : 'Optional comments...'}
              value={actionForm.comments} 
              onChange={e => setActionForm({...actionForm, comments: e.target.value})} 
            />
          </div>
          <div className="flex justify-end pt-4">
            <Button variant={actionForm.action === 'APPROVE' ? 'primary' : 'outline'} className={actionForm.action === 'REJECT' ? 'text-red-400 border-red-400 hover:bg-red-400/10' : ''} type="submit" isLoading={actionMutation.isPending}>
              Submit {actionForm.action}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Chain Modal */}
      <Modal isOpen={isCreateChainOpen} onClose={() => setIsCreateChainOpen(false)} title="Create Approval Chain">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); createChainMutation.mutate(chainForm); }}>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Chain Name</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={chainForm.name} onChange={e => setChainForm({...chainForm, name: e.target.value})} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Entity Type (e.g. PURCHASE_ORDER)</label>
            <input required type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" value={chainForm.entityType} onChange={e => setChainForm({...chainForm, entityType: e.target.value})} />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-400 mb-1">Approval Steps (in order)</label>
            {chainForm.steps.map((step, idx) => (
              <div key={idx} className="flex gap-2">
                <div className="flex-1">
                  <input 
                    required 
                    type="text" 
                    placeholder="Approver Role (e.g. PROJECT_MANAGER)"
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500" 
                    value={step.approverRole} 
                    onChange={e => {
                      const newSteps = [...chainForm.steps];
                      newSteps[idx].approverRole = e.target.value;
                      setChainForm({...chainForm, steps: newSteps});
                    }} 
                  />
                </div>
                {idx > 0 && (
                  <Button type="button" variant="ghost" onClick={() => {
                    const newSteps = chainForm.steps.filter((_, i) => i !== idx);
                    setChainForm({...chainForm, steps: newSteps});
                  }}>
                    <X size={16} className="text-red-400"/>
                  </Button>
                )}
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setChainForm({...chainForm, steps: [...chainForm.steps, { approverRole: '' }]})}>
              <Plus size={14} className="mr-1"/> Add Step
            </Button>
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={createChainMutation.isPending}>Save Chain</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
