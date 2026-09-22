import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Building2, MapPin, Plus, Navigation, Layers, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Projects() {
  const queryClient = useQueryClient();
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    status: 'ACTIVE',
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      return apiClient<any[]>('/projects');
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiClient<any>('/projects', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsNewProjectModalOpen(false);
      setFormData({
        code: '',
        name: '',
        description: '',
        status: 'ACTIVE',
      });
    },
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createProjectMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Projects & Sites</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage construction projects, geographical sites, and zone geofences.
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus size={16} />}
          onClick={() => setIsNewProjectModalOpen(true)}
        >
          New Project
        </Button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-6 space-y-4">
              <div className="flex justify-between">
                <Skeleton className="w-28 h-5" />
                <Skeleton className="w-16 h-5 rounded-full" />
              </div>
              <Skeleton className="w-full h-12" />
              <div className="pt-4 border-t border-slate-100 flex justify-between">
                <Skeleton className="w-20 h-4" />
                <Skeleton className="w-20 h-4" />
              </div>
            </Card>
          ))
        ) : projects.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={<Building2 size={28} />}
              title="No Construction Projects Found"
              description="Create your first construction project to configure job sites, geofences, and assign trade crews."
              actionLabel="New Project"
              onAction={() => setIsNewProjectModalOpen(true)}
            />
          </div>
        ) : (
          projects.map((proj: any) => (
            <Card
              key={proj.id}
              hoverEffect
              onClick={() => setSelectedProject(proj)}
              className="cursor-pointer flex flex-col justify-between"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 border border-amber-500/20 flex items-center justify-center font-extrabold text-sm shrink-0">
                    {proj.code?.slice(0, 3) || 'PRJ'}
                  </div>
                  <div>
                    <CardTitle className="text-base">{proj.name}</CardTitle>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{proj.code}</p>
                  </div>
                </div>
                <Badge variant={proj.status === 'ACTIVE' ? 'success' : 'neutral'} size="sm" dot>
                  {proj.status || 'ACTIVE'}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4 pt-1">
                {proj.description && (
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {proj.description}
                  </p>
                )}

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <MapPin size={14} className="text-amber-600" />
                      Job Sites
                    </span>
                    <strong className="font-mono">{proj.sites?.length || 0} sites</strong>
                  </div>

                  <div className="flex items-center justify-between text-slate-700">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <Layers size={14} className="text-blue-600" />
                      Operational Zones
                    </span>
                    <strong className="font-mono">
                      {proj.sites?.reduce((acc: number, s: any) => acc + (s.zones?.length || 0), 0) || 0} zones
                    </strong>
                  </div>
                </div>
              </CardContent>

              <div className="px-5 py-3 bg-slate-50/50 border-t border-slate-100 rounded-b-xl flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1 text-emerald-700 font-medium">
                  <ShieldCheck size={13} /> Geofencing Active
                </span>
                <span className="text-amber-600 font-semibold hover:underline">View Sites →</span>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Project & Sites Detail Drawer */}
      <Drawer
        isOpen={!!selectedProject}
        onClose={() => setSelectedProject(null)}
        title={selectedProject ? selectedProject.name : ''}
        subtitle={selectedProject ? `Project Code: ${selectedProject.code}` : ''}
        width="lg"
      >
        {selectedProject && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <span className="text-slate-500 block uppercase font-bold text-[10px]">Description</span>
              <p className="text-slate-800 leading-relaxed">
                {selectedProject.description || 'No detailed scope description provided.'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                <Navigation size={14} className="text-amber-600" />
                Configured Job Sites ({selectedProject.sites?.length || 0})
              </h3>

              {(!selectedProject.sites || selectedProject.sites.length === 0) ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No physical site locations currently mapped to this project.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedProject.sites.map((site: any) => (
                    <div
                      key={site.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900">{site.name}</h4>
                        <Badge variant="orange" size="sm">
                          Radius: {site.radiusMeters || 200}m
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div>Lat: {site.latitude?.toFixed(4) || '19.0760'}</div>
                        <div>Lng: {site.longitude?.toFixed(4) || '72.8777'}</div>
                      </div>

                      {site.zones && site.zones.length > 0 && (
                        <div className="pt-2 border-t border-slate-100">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                            Work Zones
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {site.zones.map((zone: any) => (
                              <span
                                key={zone.id}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                              >
                                {zone.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* New Project Modal */}
      <Modal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        title="Create Construction Project"
        description="Initialize a new project scope to associate sites, workforce, and contractors."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Project Code *</label>
            <input
              type="text"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              placeholder="e.g. PRJ-METRO-04"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Project Name *</label>
            <input
              type="text"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              placeholder="e.g. Metro Line 3 Underground Section"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              placeholder="Scope details, location, structural phases..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsNewProjectModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={createProjectMutation.isPending}
            >
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
