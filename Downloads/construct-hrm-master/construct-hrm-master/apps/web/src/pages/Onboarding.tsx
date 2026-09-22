import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { ClipboardList, Play, CheckCircle, FileText, CheckSquare, Square, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Onboarding() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'instances' | 'templates'>('instances');
  
  const [isInstanceModalOpen, setIsInstanceModalOpen] = useState(false);
  const [newInstance, setNewInstance] = useState({ employeeId: '', templateId: '' });
  
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    tasks: [{ title: '', description: '' }]
  });

  const { data: templates = [], isLoading: loadingTemplates } = useQuery({
    queryKey: ['onboarding-templates'],
    queryFn: () => apiClient<any[]>('/onboarding/templates')
  });

  const { data: instances = [], isLoading: loadingInstances } = useQuery({
    queryKey: ['onboarding-instances'],
    queryFn: () => apiClient<any[]>('/onboarding/instances')
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => apiClient<any[]>('/employees')
  });

  const activeOnboarding = instances.filter((i: any) => i.status === 'IN_PROGRESS').length;
  const completed = instances.filter((i: any) => i.status === 'COMPLETED').length;
  const totalTemplates = templates.length;

  const createTemplateMutation = useMutation({
    mutationFn: (data: any) => apiClient('/onboarding/templates', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-templates'] });
      setIsTemplateModalOpen(false);
      setNewTemplate({ name: '', description: '', tasks: [{ title: '', description: '' }] });
    }
  });

  const createInstanceMutation = useMutation({
    mutationFn: (data: any) => apiClient('/onboarding/instances', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-instances'] });
      setIsInstanceModalOpen(false);
      setNewInstance({ employeeId: '', templateId: '' });
    }
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ instanceId, taskId, isCompleted }: { instanceId: string, taskId: string, isCompleted: boolean }) => 
      apiClient(`/onboarding/instances/${instanceId}/tasks/${taskId}`, { 
        method: 'PATCH', 
        body: JSON.stringify({ isCompleted }) 
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['onboarding-instances'] })
  });

  const completeInstanceMutation = useMutation({
    mutationFn: (instanceId: string) => apiClient(`/onboarding/instances/${instanceId}/complete`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['onboarding-instances'] })
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Onboarding & Checklists</h1>
        <div className="flex gap-2">
          <Button onClick={() => setIsTemplateModalOpen(true)} variant="outline" leftIcon={<FileText size={16} />}>New Template</Button>
          <Button onClick={() => setIsInstanceModalOpen(true)} variant="primary" leftIcon={<Play size={16} />}>Start Onboarding</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Active Onboarding</p>
            <p className="text-2xl font-bold text-white">{activeOnboarding}</p>
          </div>
          <Play className="text-blue-400" size={32} />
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
            <p className="text-sm text-slate-400">Templates</p>
            <p className="text-2xl font-bold text-white">{totalTemplates}</p>
          </div>
          <FileText className="text-amber-400" size={32} />
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="border-b border-slate-800 flex">
          <button 
            className={`px-6 py-3 text-sm font-medium border-b-2 ${activeTab === 'instances' ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('instances')}
          >
            Active Onboarding
          </button>
          <button 
            className={`px-6 py-3 text-sm font-medium border-b-2 ${activeTab === 'templates' ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            onClick={() => setActiveTab('templates')}
          >
            Templates
          </button>
        </div>

        <div className="p-6">
          {activeTab === 'instances' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {loadingInstances ? (
                <Skeleton className="h-48 w-full" />
              ) : instances.length === 0 ? (
                <div className="col-span-2"><EmptyState icon={<ClipboardList size={24} />} title="No active onboarding" description="" /></div>
              ) : instances.map((instance: any) => {
                const totalTasks = instance.tasks.length;
                const completedTasks = instance.tasks.filter((t: any) => t.isCompleted).length;
                const allCompleted = totalTasks > 0 && totalTasks === completedTasks;
                
                return (
                  <div key={instance.id} className="bg-slate-800 rounded-lg p-5 border border-slate-700">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-medium text-white">{instance.employee?.firstName} {instance.employee?.lastName}</h3>
                        <p className="text-xs text-slate-400 mt-1">Template: {instance.template?.name}</p>
                      </div>
                      <Badge className={instance.status === 'COMPLETED' ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}>
                        {instance.status}
                      </Badge>
                    </div>
                    
                    <div className="mb-4">
                      <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Progress</span>
                        <span>{completedTasks} / {totalTasks} Tasks</span>
                      </div>
                      <div className="w-full bg-slate-700 rounded-full h-2">
                        <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${totalTasks ? (completedTasks/totalTasks)*100 : 0}%` }} />
                      </div>
                    </div>

                    <div className="space-y-2 mb-4 max-h-48 overflow-y-auto pr-2">
                      {instance.tasks.map((task: any) => (
                        <div key={task.id} className="flex items-start gap-3 bg-slate-900/50 p-2 rounded">
                          <button 
                            disabled={instance.status === 'COMPLETED'}
                            className="mt-0.5 text-slate-400 hover:text-blue-400 disabled:opacity-50"
                            onClick={() => toggleTaskMutation.mutate({ instanceId: instance.id, taskId: task.id, isCompleted: !task.isCompleted })}
                          >
                            {task.isCompleted ? <CheckSquare size={16} className="text-emerald-400" /> : <Square size={16} />}
                          </button>
                          <div>
                            <p className={`text-sm ${task.isCompleted ? 'text-slate-500 line-through' : 'text-slate-300'}`}>{task.title}</p>
                            {task.description && <p className="text-xs text-slate-500 mt-0.5">{task.description}</p>}
                          </div>
                        </div>
                      ))}
                    </div>

                    {instance.status !== 'COMPLETED' && (
                      <Button 
                        variant="primary" 
                        className="w-full"
                        disabled={!allCompleted}
                        onClick={() => completeInstanceMutation.mutate(instance.id)}
                      >
                        {allCompleted ? 'Complete Onboarding' : 'Complete All Tasks to Finish'}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {loadingTemplates ? (
                <Skeleton className="h-32 w-full" />
              ) : templates.length === 0 ? (
                <div className="col-span-full"><EmptyState icon={<FileText size={24} />} title="No templates found" description="" /></div>
              ) : templates.map((template: any) => (
                <div key={template.id} className="bg-slate-800 rounded-lg p-5 border border-slate-700">
                  <h3 className="font-medium text-white mb-2">{template.name}</h3>
                  <p className="text-sm text-slate-400 mb-4 h-10 overflow-hidden text-ellipsis">{template.description}</p>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">{template.tasks?.length || 0} Tasks</span>
                    <Button size="sm" variant="outline" onClick={() => {
                      setNewInstance({ employeeId: '', templateId: template.id });
                      setIsInstanceModalOpen(true);
                    }}>Use Template</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={isInstanceModalOpen} onClose={() => setIsInstanceModalOpen(false)} title="Start Onboarding">
        <form onSubmit={(e) => { e.preventDefault(); createInstanceMutation.mutate(newInstance); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Employee</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newInstance.employeeId} onChange={e => setNewInstance({...newInstance, employeeId: e.target.value})} required>
              <option value="">Select Employee</option>
              {employees.map((emp: any) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Template</label>
            <select className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              value={newInstance.templateId} onChange={e => setNewInstance({...newInstance, templateId: e.target.value})} required>
              <option value="">Select Template</option>
              {templates.map((tpl: any) => <option key={tpl.id} value={tpl.id}>{tpl.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsInstanceModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Start Onboarding</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isTemplateModalOpen} onClose={() => setIsTemplateModalOpen(false)} title="Create Template">
        <form onSubmit={(e) => { e.preventDefault(); createTemplateMutation.mutate(newTemplate); }} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Template Name</label>
            <input type="text" className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newTemplate.name} onChange={e => setNewTemplate({...newTemplate, name: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Description</label>
            <textarea className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={newTemplate.description} onChange={e => setNewTemplate({...newTemplate, description: e.target.value})} />
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm text-slate-400">Tasks</label>
              <Button type="button" size="sm" variant="outline" leftIcon={<Plus size={14}/>} 
                onClick={() => setNewTemplate({...newTemplate, tasks: [...newTemplate.tasks, { title: '', description: '' }]})}>
                Add Task
              </Button>
            </div>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
              {newTemplate.tasks.map((task, idx) => (
                <div key={idx} className="bg-slate-900 p-3 rounded-lg border border-slate-700 space-y-2">
                  <input type="text" placeholder="Task Title" required
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    value={task.title} onChange={e => {
                      const newTasks = [...newTemplate.tasks];
                      newTasks[idx].title = e.target.value;
                      setNewTemplate({...newTemplate, tasks: newTasks});
                    }} />
                  <input type="text" placeholder="Description (Optional)"
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    value={task.description} onChange={e => {
                      const newTasks = [...newTemplate.tasks];
                      newTasks[idx].description = e.target.value;
                      setNewTemplate({...newTemplate, tasks: newTasks});
                    }} />
                </div>
              ))}
            </div>
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsTemplateModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
