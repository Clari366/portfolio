import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { LogOut, ChevronRight, FileText, CheckCircle, Calculator, CreditCard } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Offboarding() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('ALL');
  
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [newExit, setNewExit] = useState({
    employeeId: '',
    reason: '',
    lastWorkingDay: '',
    exitType: 'RESIGNATION'
  });

  const [selectedSettlement, setSelectedSettlement] = useState<string | null>(null);

  const { data: exits = [], isLoading } = useQuery({
    queryKey: ['exit-requests'],
    queryFn: () => apiClient<any[]>('/offboarding/exit-requests')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  const { data: settlementData, isLoading: loadingSettlement } = useQuery({
    queryKey: ['exit-settlement', selectedSettlement],
    queryFn: () => apiClient<any>(`/offboarding/exit-requests/${selectedSettlement}/settlement`),
    enabled: !!selectedSettlement
  });

  const totalExits = exits.length;
  const initiated = exits.filter((e: any) => e.status === 'INITIATED').length;
  const inProgress = exits.filter((e: any) => ['HR_REVIEW', 'CLEARANCE', 'SETTLEMENT'].includes(e.status)).length;
  const completed = exits.filter((e: any) => e.status === 'COMPLETED').length;

  const initiateMutation = useMutation({
    mutationFn: (data: any) => apiClient('/offboarding/exit-requests', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exit-requests'] });
      setIsExitModalOpen(false);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string, status: string }) => 
      apiClient(`/offboarding/exit-requests/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exit-requests'] })
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED': return <Badge className="bg-emerald-500/10 text-emerald-400">Completed</Badge>;
      case 'INITIATED': return <Badge className="bg-slate-500/10 text-slate-400">Initiated</Badge>;
      case 'HR_REVIEW': return <Badge className="bg-amber-500/10 text-amber-400">HR Review</Badge>;
      case 'CLEARANCE': return <Badge className="bg-blue-500/10 text-blue-400">Clearance</Badge>;
      case 'SETTLEMENT': return <Badge className="bg-purple-500/10 text-purple-400">Settlement</Badge>;
      default: return <Badge className="bg-slate-500/10 text-slate-400">{status}</Badge>;
    }
  };

  const getNextStatus = (currentStatus: string) => {
    switch (currentStatus) {
      case 'INITIATED': return 'HR_REVIEW';
      case 'HR_REVIEW': return 'CLEARANCE';
      case 'CLEARANCE': return 'SETTLEMENT';
      case 'SETTLEMENT': return 'COMPLETED';
      default: return null;
    }
  };

  const filteredExits = filter === 'ALL' ? exits : exits.filter((e: any) => {
    if (filter === 'IN_PROGRESS') return ['HR_REVIEW', 'CLEARANCE', 'SETTLEMENT'].includes(e.status);
    return e.status === filter;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Offboarding</h1>
        <Button onClick={() => setIsExitModalOpen(true)} variant="primary" leftIcon={<LogOut size={16} />}>Initiate Exit</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Total Exits</p>
            <p className="text-2xl font-bold text-white">{totalExits}</p>
          </div>
          <LogOut className="text-blue-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Initiated</p>
            <p className="text-2xl font-bold text-white">{initiated}</p>
          </div>
          <FileText className="text-amber-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">In Progress</p>
            <p className="text-2xl font-bold text-white">{inProgress}</p>
          </div>
          <Calculator className="text-purple-400" size={32} />
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Completed</p>
            <p className="text-2xl font-bold text-white">{completed}</p>
          </div>
          <CheckCircle className="text-emerald-400" size={32} />
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-white">Exit Requests</h2>
          <select 
            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={filter} onChange={e => setFilter(e.target.value)}
          >
            <option value="ALL">All Requests</option>
            <option value="INITIATED">Initiated</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <table className="w-full">
          <thead className="bg-slate-950/50">
            <tr>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Employee</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Type & Reason</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Dates</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Status</th>
              <th className="text-right text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {isLoading ? (
              <tr><td colSpan={5} className="p-4"><Skeleton className="h-10 w-full" /></td></tr>
            ) : filteredExits.length === 0 ? (
              <tr><td colSpan={5} className="p-8"><EmptyState icon={<LogOut size={24} />} title="No exits found" description="" /></td></tr>
            ) : filteredExits.map((item: any) => {
              const nextStatus = getNextStatus(item.status);
              return (
                <tr key={item.id} className="hover:bg-slate-800/50">
                  <td className="px-4 py-3 text-sm text-slate-300 font-medium">
                    {item.employee?.firstName} {item.employee?.lastName}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-300">
                    <span className="block text-xs text-slate-400 mb-1">{item.exitType}</span>
                    {item.reason}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-300">
                    <span className="block text-xs text-slate-400">Req: {new Date(item.requestDate).toLocaleDateString()}</span>
                    <span>LWD: {new Date(item.lastWorkingDay).toLocaleDateString()}</span>
                  </td>
                  <td className="px-4 py-3 text-sm">{getStatusBadge(item.status)}</td>
                  <td className="px-4 py-3 text-sm text-right flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedSettlement(item.id)} title="View Settlement">
                      <Calculator size={14} className="mr-1" /> Calc
                    </Button>
                    {nextStatus && (
                      <Button size="sm" variant="primary" onClick={() => statusMutation.mutate({ id: item.id, status: nextStatus })}>
                        Move to {nextStatus.replace('_', ' ')} <ChevronRight size={14} />
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isExitModalOpen} onClose={() => setIsExitModalOpen(false)} title="Initiate Exit">
        <form onSubmit={(e) => { e.preventDefault(); initiateMutation.mutate(newExit); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Employee</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newExit.employeeId} onChange={e => setNewExit({...newExit, employeeId: e.target.value})} required>
              <option value="">Select Employee</option>
              {employees.map((emp: any) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Exit Type</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newExit.exitType} onChange={e => setNewExit({...newExit, exitType: e.target.value})} required>
              <option value="RESIGNATION">Resignation</option>
              <option value="TERMINATION">Termination</option>
              <option value="CONTRACT_END">Contract End</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Last Working Day</label>
            <input type="date" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newExit.lastWorkingDay} onChange={e => setNewExit({...newExit, lastWorkingDay: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Reason</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newExit.reason} onChange={e => setNewExit({...newExit, reason: e.target.value})} required />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsExitModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit</Button>
          </div>
        </form>
      </Modal>

      <Drawer isOpen={!!selectedSettlement} onClose={() => setSelectedSettlement(null)} title="Final Settlement Details" width="md">
        {loadingSettlement ? (
          <div className="space-y-4 p-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>
        ) : settlementData ? (
          <div className="space-y-6">
            <div className="bg-slate-800 rounded-lg p-5 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2"><CreditCard size={18} /> Earnings</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-300"><span>Pending Salary</span><span>₹{settlementData.pendingSalary || 0}</span></div>
                <div className="flex justify-between text-slate-300"><span>Leave Encashment</span><span>₹{settlementData.leaveEncashment || 0}</span></div>
                <div className="flex justify-between text-slate-300"><span>Gratuity</span><span>₹{settlementData.gratuity || 0}</span></div>
                <div className="flex justify-between text-slate-300"><span>Bonus</span><span>₹{settlementData.bonus || 0}</span></div>
                <div className="pt-2 mt-2 border-t border-slate-700 flex justify-between font-medium text-white">
                  <span>Total Earnings</span><span>₹{(settlementData.pendingSalary || 0) + (settlementData.leaveEncashment || 0) + (settlementData.gratuity || 0) + (settlementData.bonus || 0)}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-800 rounded-lg p-5 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2 text-red-400"><Calculator size={18} /> Deductions</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-300"><span>Advance/Loans</span><span className="text-red-400">-₹{settlementData.advanceDeductions || 0}</span></div>
                <div className="flex justify-between text-slate-300"><span>Notice Period Penalty</span><span className="text-red-400">-₹{settlementData.noticePeriodPenalty || 0}</span></div>
                <div className="flex justify-between text-slate-300"><span>Asset Recovery</span><span className="text-red-400">-₹{settlementData.assetRecovery || 0}</span></div>
                <div className="pt-2 mt-2 border-t border-slate-700 flex justify-between font-medium text-white">
                  <span>Total Deductions</span><span className="text-red-400">-₹{(settlementData.advanceDeductions || 0) + (settlementData.noticePeriodPenalty || 0) + (settlementData.assetRecovery || 0)}</span>
                </div>
              </div>
            </div>

            <div className="bg-emerald-500/10 rounded-lg p-5 border border-emerald-500/20">
              <div className="flex justify-between items-center">
                <span className="text-lg font-medium text-emerald-400">Net Settlement</span>
                <span className="text-2xl font-bold text-emerald-400">₹{settlementData.netSettlement || 0}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8"><EmptyState icon={<Calculator size={24} />} title="No settlement data" description="Settlement calculation is pending or unavailable." /></div>
        )}
      </Drawer>
    </div>
  );
}
