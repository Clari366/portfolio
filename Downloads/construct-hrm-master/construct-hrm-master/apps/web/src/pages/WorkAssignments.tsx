import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  GitBranch,
  Building2,
  HardHat,
  Users,
  Clock,
  ArrowRight,
  Plus,
  Search,
  CheckCircle2,
  Layers,
} from 'lucide-react';

export function WorkAssignments() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);

  // Form state for assignment/transfer
  const [formData, setFormData] = useState<{
    employeeId: string;
    projectId: string;
    siteId: string;
    zoneId: string;
    tradeId: string;
    contractorId?: string;
    supervisorId: string;
    shiftTemplateId: string;
    title: string;
    description: string;
    effectiveFrom: string;
  }>({
    employeeId: '',
    projectId: '',
    siteId: '',
    zoneId: '',
    tradeId: '',
    contractorId: '',
    supervisorId: '',
    shiftTemplateId: '',
    title: 'Site Construction Gang Assignment',
    description: '',
    effectiveFrom: new Date().toISOString().split('T')[0],
  });

  // Queries
  const { data: assignments = [], isLoading } = useQuery<any[]>({
    queryKey: ['work-assignments', selectedProject],
    queryFn: () =>
      apiClient(
        selectedProject
          ? `/work-assignments?projectId=${selectedProject}`
          : '/work-assignments',
      ),
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees'],
    queryFn: () => apiClient('/employees'),
  });

  const { data: projects = [] } = useQuery<any[]>({
    queryKey: ['projects'],
    queryFn: () => apiClient('/projects'),
  });

  const { data: shifts = [] } = useQuery<any[]>({
    queryKey: ['shifts-templates'],
    queryFn: () => apiClient('/shifts/templates'),
  });

  const { data: supervisors = [] } = useQuery<any[]>({
    queryKey: ['supervisors'],
    queryFn: () => apiClient<any[]>('/work-assignments/supervisors').catch(() => []),
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: any) =>
      apiClient('/work-assignments', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-assignments'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const transferMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiClient(`/work-assignments/${id}/transfer`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-assignments'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const resetForm = () => {
    setFormData({
      employeeId: '',
      projectId: '',
      siteId: '',
      zoneId: '',
      tradeId: '',
      supervisorId: '',
      shiftTemplateId: '',
      title: 'Site Construction Gang Assignment',
      description: '',
      effectiveFrom: new Date().toISOString().split('T')[0],
    });
    setSelectedAssignment(null);
  };

  const handleOpenTransfer = (assignment: any) => {
    setSelectedAssignment(assignment);
    setFormData({
      employeeId: assignment.employeeId,
      projectId: assignment.projectId,
      siteId: assignment.siteId,
      zoneId: assignment.zoneId || '',
      tradeId: assignment.tradeId || '',
      supervisorId: assignment.supervisorId || '',
      shiftTemplateId: assignment.shiftTemplateId || '',
      title: `Transfer: ${assignment.title}`,
      description: assignment.description || '',
      effectiveFrom: new Date().toISOString().split('T')[0],
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAssignment) {
      transferMutation.mutate({ id: selectedAssignment.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  // Find sites and zones for selected project in form
  const selectedProjectData = projects.find((p) => p.id === formData.projectId);
  const availableSites = selectedProjectData?.sites || [];
  const selectedSiteData = availableSites.find((s: any) => s.id === formData.siteId);
  const availableZones = selectedSiteData?.zones || [];

  const filteredAssignments = assignments.filter((a) => {
    const workerName = `${a.employee?.firstName || ''} ${a.employee?.lastName || ''}`.toLowerCase();
    const trade = (a.trade?.name || '').toLowerCase();
    const projectName = (a.project?.name || '').toLowerCase();
    const query = searchTerm.toLowerCase();
    return workerName.includes(query) || trade.includes(query) || projectName.includes(query);
  });

  const activeCount = assignments.filter((a) => a.status === 'ACTIVE').length;
  const projectCount = new Set(assignments.map((a) => a.projectId)).size;
  const siteCount = new Set(assignments.map((a) => a.siteId)).size;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-500 mb-1">
            <GitBranch size={14} />
            Construction Workforce Backbone
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Workforce Assignments & Deployments
          </h1>
          <p className="text-sm text-slate-500">
            Map workers across Project $\rightarrow$ Site $\rightarrow$ Zone $\rightarrow$ Supervisor $\rightarrow$ Shift
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm rounded-xl transition-all shadow-sm shadow-amber-500/20"
        >
          <Plus size={16} />
          Deploy / Transfer Worker
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Deployments</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <HardHat size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{activeCount}</p>
          <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
            <CheckCircle2 size={12} />
            Active on site today
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Projects</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Building2 size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{projectCount}</p>
          <p className="text-xs text-slate-500 font-medium mt-1">Across Metro & Commercial Sites</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Geofenced Sites</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Layers size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{siteCount}</p>
          <p className="text-xs text-slate-500 font-medium mt-1">Bound to Active Geofences</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Assigned Gangs</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <Users size={18} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{assignments.length}</p>
          <p className="text-xs text-slate-500 font-medium mt-1">With Supervisor Lead</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search worker name, trade (Mason, Barbender), or project..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
        <select
          value={selectedProject}
          onChange={(e) => setSelectedProject(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} - {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Assignment Matrix Cards & Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 tracking-tight">Active Work Assignment Matrix</h2>
          <span className="text-xs text-slate-500">{filteredAssignments.length} Assignments Loaded</span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 text-sm">Loading work assignment matrix...</div>
        ) : filteredAssignments.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">No work assignments found matching criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Worker / Artisan</th>
                  <th className="py-3 px-4">Trade & Contractor</th>
                  <th className="py-3 px-4">Project & Site Deployment</th>
                  <th className="py-3 px-4">Zone / Block</th>
                  <th className="py-3 px-4">Shift Schedule</th>
                  <th className="py-3 px-4">Effective From</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssignments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {a.employee?.firstName} {a.employee?.lastName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {a.employee?.code || 'EMP-SITE'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        {a.trade?.name || 'General Construction'}
                      </span>
                      {a.contractor && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          {a.contractor.name}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 flex items-center gap-1.5">
                        <Building2 size={13} className="text-blue-500" />
                        {a.project?.name || 'Project'}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <span className="text-slate-400">Site:</span> {a.site?.name || 'Site Office'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded-md text-slate-700">
                        {a.zone?.name || 'Full Site'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-medium text-slate-800 flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" />
                        {a.shiftTemplate?.name || 'Standard Day Shift'}
                      </div>
                      {a.shiftTemplate && (
                        <div className="text-[11px] text-slate-500 font-mono">
                          {a.shiftTemplate.startTime} - {a.shiftTemplate.endTime}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 font-mono">
                      {new Date(a.effectiveFrom).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          a.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${a.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenTransfer(a)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg transition-colors"
                      >
                        <ArrowRight size={13} />
                        Transfer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Deploy / Transfer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedAssignment ? 'Transfer Worker Deployment' : 'Deploy Worker to Site & Zone'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Establishes the authoritative work assignment for geofence validation & muster
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              {/* Worker Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Worker / Employee *
                </label>
                <select
                  required
                  disabled={!!selectedAssignment}
                  value={formData.employeeId}
                  onChange={(e) => {
                    const emp = employees.find((x) => x.id === e.target.value);
                    setFormData({
                      ...formData,
                      employeeId: e.target.value,
                      tradeId: emp?.tradeId || formData.tradeId,
                      contractorId: emp?.contractorId || formData.contractorId,
                    });
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                >
                  <option value="">Select Worker...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'General'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Project & Site */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Project *
                  </label>
                  <select
                    required
                    value={formData.projectId}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        projectId: e.target.value,
                        siteId: '',
                        zoneId: '',
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="">Select Project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Site / Gate *
                  </label>
                  <select
                    required
                    disabled={!formData.projectId}
                    value={formData.siteId}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        siteId: e.target.value,
                        zoneId: '',
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="">Select Site...</option>
                    {availableSites.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Zone & Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Zone / Block (Optional)
                  </label>
                  <select
                    disabled={!formData.siteId || availableZones.length === 0}
                    value={formData.zoneId}
                    onChange={(e) => setFormData({ ...formData, zoneId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="">All Zones</option>
                    {availableZones.map((z: any) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Shift Template *
                  </label>
                  <select
                    required
                    value={formData.shiftTemplateId}
                    onChange={(e) => setFormData({ ...formData, shiftTemplateId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="">Select Shift...</option>
                    {shifts.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime}-{s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Effective From */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Effective From Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.effectiveFrom}
                  onChange={(e) => setFormData({ ...formData, effectiveFrom: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Lead Supervisor */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Lead Supervisor / Gang In-Charge
                </label>
                <select
                  value={formData.supervisorId}
                  onChange={(e) => setFormData({ ...formData, supervisorId: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                >
                  <option value="">Select Supervisor...</option>
                  {supervisors.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Gang Assignment Title / Notes
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Concourse Pier 12 Masonry Gang"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || transferMutation.isPending}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl shadow-xs transition-all disabled:opacity-50"
                >
                  {createMutation.isPending || transferMutation.isPending
                    ? 'Processing...'
                    : selectedAssignment
                    ? 'Confirm Transfer'
                    : 'Confirm Deployment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
