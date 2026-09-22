import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  MapPin,
  Plus,
  Compass,
  CheckCircle2,
  XCircle,
  Search,
  Navigation,
} from 'lucide-react';

export function Locations() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);

  // Test geofence simulator state
  const [testLocationId, setTestLocationId] = useState('');
  const [testLat, setTestLat] = useState('19.1136');
  const [testLon, setTestLon] = useState('72.8697');
  const [testResult, setTestResult] = useState<any>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    address: '',
    latitude: '19.1136',
    longitude: '72.8697',
    radiusMeters: '150',
    projectId: '',
    siteId: '',
    status: 'ACTIVE',
  });

  const { data: locations = [], isLoading } = useQuery<any[]>({
    queryKey: ['locations'],
    queryFn: () => apiClient('/locations'),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) =>
      apiClient('/locations', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiClient(`/locations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient(`/locations/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, latitude, longitude }: { id: string; latitude: number; longitude: number }) =>
      apiClient(`/locations/${id}/verify-geofence`, {
        method: 'POST',
        body: JSON.stringify({ latitude, longitude }),
      }),
    onSuccess: (data) => {
      setTestResult(data);
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      address: '',
      latitude: '19.1136',
      longitude: '72.8697',
      radiusMeters: '150',
      projectId: '',
      siteId: '',
      status: 'ACTIVE',
    });
    setSelectedLocation(null);
  };

  const handleEdit = (loc: any) => {
    setSelectedLocation(loc);
    setFormData({
      name: loc.name,
      code: loc.code || '',
      address: loc.address || '',
      latitude: loc.latitude.toString(),
      longitude: loc.longitude.toString(),
      radiusMeters: loc.radiusMeters.toString(),
      projectId: loc.projectId || '',
      siteId: loc.siteId || '',
      status: loc.status || 'ACTIVE',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLocation) {
      updateMutation.mutate({ id: selectedLocation.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleTestGeofence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testLocationId) return;
    verifyMutation.mutate({
      id: testLocationId,
      latitude: parseFloat(testLat),
      longitude: parseFloat(testLon),
    });
  };

  const filteredLocations = locations.filter((loc) => {
    const name = loc.name.toLowerCase();
    const address = (loc.address || '').toLowerCase();
    const query = searchTerm.toLowerCase();
    return name.includes(query) || address.includes(query);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-500 mb-1">
            <Compass size={14} />
            Site GPS Boundaries & Geofences
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Workplaces & Geofencing Manager
          </h1>
          <p className="text-sm text-slate-500">
            Define authorized punch coordinates and boundary radiuses for construction sites
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-sm shadow-blue-500/20"
        >
          <Plus size={16} />
          Add Geofence Location
        </button>
      </div>

      {/* Geofence Simulator Sandbox */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400 mb-2">
          <Navigation size={14} />
          Server-Authoritative Geofence Validation Simulator
        </div>
        <h3 className="text-lg font-bold text-white tracking-tight">
          Test Worker GPS Punch against Site Boundary
        </h3>
        <p className="text-xs text-slate-400 mt-1 max-w-2xl">
          The backend computes the exact Haversine distance between the worker's device coordinates and the assigned site geofence radius.
        </p>

        <form onSubmit={handleTestGeofence} className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Target Workplace
            </label>
            <select
              required
              value={testLocationId}
              onChange={(e) => setTestLocationId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            >
              <option value="">Select Location...</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.radiusMeters}m)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Device Latitude
            </label>
            <input
              type="text"
              required
              value={testLat}
              onChange={(e) => setTestLat(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Device Longitude
            </label>
            <input
              type="text"
              required
              value={testLon}
              onChange={(e) => setTestLon(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={verifyMutation.isPending || !testLocationId}
              className="w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md disabled:opacity-50"
            >
              {verifyMutation.isPending ? 'Verifying...' : 'Validate GPS Geofence'}
            </button>
          </div>
        </form>

        {testResult && (
          <div
            className={`mt-4 p-4 rounded-xl border flex items-center justify-between text-xs ${
              testResult.isWithinGeofence
                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
                : 'bg-red-950/50 border-red-800 text-red-300'
            }`}
          >
            <div className="flex items-center gap-3">
              {testResult.isWithinGeofence ? (
                <CheckCircle2 size={24} className="text-emerald-400 shrink-0" />
              ) : (
                <XCircle size={24} className="text-red-400 shrink-0" />
              )}
              <div>
                <p className="font-bold text-sm text-white">
                  {testResult.isWithinGeofence ? 'Geofence Verified: PUNCH PERMITTED' : 'Geofence Breach: PUNCH BLOCKED'}
                </p>
                <p className="mt-0.5">
                  Distance: <span className="font-mono font-bold text-white">{testResult.distanceMeters} meters</span> (Allowed Radius: {testResult.radiusMeters}m)
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full uppercase font-bold text-[10px] tracking-wider bg-black/40">
              {testResult.isWithinGeofence ? 'IN-BOUNDS' : 'OUT-OF-BOUNDS'}
            </span>
          </div>
        )}
      </div>

      {/* Locations List */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
          <div>
            <h2 className="text-sm font-bold text-slate-800 tracking-tight">Configured Workplaces & Site Perimeters</h2>
            <span className="text-xs text-slate-500">{filteredLocations.length} Geofenced Locations</span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search geofences..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 text-sm">Loading locations...</div>
        ) : filteredLocations.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">No workplace geofences defined.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLocations.map((loc) => (
              <div key={loc.id} className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl mt-0.5">
                    <MapPin size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{loc.name}</h3>
                      <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                        {loc.code || 'LOC'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {loc.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{loc.address || 'Site Area Coordinates'}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600 font-mono">
                      <span>Lat: {loc.latitude.toFixed(6)}</span>
                      <span>•</span>
                      <span>Long: {loc.longitude.toFixed(6)}</span>
                      <span>•</span>
                      <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                        Radius: {loc.radiusMeters}m
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => {
                      setTestLocationId(loc.id);
                      setTestLat(loc.latitude.toString());
                      setTestLon(loc.longitude.toString());
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors"
                  >
                    Simulate
                  </button>
                  <button
                    onClick={() => handleEdit(loc)}
                    className="px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this geofence location?')) {
                        deleteMutation.mutate(loc.id);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Location Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {selectedLocation ? 'Edit Geofenced Workplace' : 'Add Geofenced Workplace'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Location Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Pier 10-18 Gate Entry"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Latitude *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Longitude *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Geofence Radius ({formData.radiusMeters} meters)
                  </label>
                </div>
                <input
                  type="range"
                  min="25"
                  max="500"
                  step="25"
                  value={formData.radiusMeters}
                  onChange={(e) => setFormData({ ...formData, radiusMeters: e.target.value })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Physical Address
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="e.g., Western Express Highway, Andheri East"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition-all shadow-xs disabled:opacity-50"
                >
                  Save Workplace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
