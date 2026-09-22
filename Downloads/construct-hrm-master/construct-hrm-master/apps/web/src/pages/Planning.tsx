import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  TrendingUp,
  Users,
  AlertTriangle,
  Search,
  Layers,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Planning() {
  const [searchTerm, setSearchTerm] = useState('');

  const { data: forecast = [], isLoading } = useQuery({
    queryKey: ['workforceForecast'],
    queryFn: async () => apiClient<any[]>('/planning/forecast'),
  });

  const totalReqs = forecast.length;
  const optimalCount = forecast.filter(
    (f: any) => f.status === 'OPTIMAL' || f.status === 'SURPLUS'
  ).length;
  const shortageCount = forecast.filter((f: any) => f.status === 'SHORTAGE').length;

  const filteredForecast = forecast.filter((row: any) => {
    const projectName = (row.projectName || '').toLowerCase();
    const tradeName = (row.tradeName || '').toLowerCase();
    return (
      projectName.includes(searchTerm.toLowerCase()) ||
      tradeName.includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Labor Planning & Leveling
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Forecast site labor requirements, identify critical trade shortages, and balance crew allocations.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Trade Demand
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Users size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 font-mono">{totalReqs}</span>
            <span className="text-xs text-slate-500">skill slots</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Active project phases requiring workforce</p>
        </Card>

        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Optimal Allocations
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-600 font-mono">{optimalCount}</span>
            <span className="text-xs text-slate-500">fulfilled</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Sufficient trade headcount deployed</p>
        </Card>

        <Card hoverEffect className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Critical Shortages
            </span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-rose-600 font-mono">{shortageCount}</span>
            <span className="text-xs text-slate-500">deficits</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Immediate subcontractor requisition needed</p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by project or trade skill..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-white transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Resource Leveling Forecast Table */}
      <div className="bg-white shadow-xs rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Resource Leveling Demand Table</h2>
          <span className="text-xs font-mono text-slate-500">{filteredForecast.length} Forecasts</span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Project
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Trade / Skill
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Demand Period
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Required
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Allocated
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Variance Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="w-36 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-24 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-32 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-12 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-12 h-4" /></td>
                    <td className="px-6 py-4 text-right"><Skeleton className="w-20 h-5 rounded-full ml-auto" /></td>
                  </tr>
                ))
              ) : filteredForecast.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState
                      icon={<Layers size={28} />}
                      title="No Workforce Forecast Data"
                      description="No labor requirements are defined for the upcoming phase schedule. Requirements will populate based on project site milestones."
                    />
                  </td>
                </tr>
              ) : (
                filteredForecast.map((row: any) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900">
                      {row.projectName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600 font-medium">
                      {row.tradeName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-500">
                      {new Date(row.startDate).toLocaleDateString()} —{' '}
                      {new Date(row.endDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-mono text-xs font-bold text-slate-800">
                      {row.requiredCount} workers
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-mono text-xs font-bold text-slate-800">
                      {row.allocatedCount} workers
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <Badge
                        variant={
                          row.status === 'OPTIMAL'
                            ? 'success'
                            : row.status === 'SURPLUS'
                            ? 'info'
                            : 'danger'
                        }
                        size="sm"
                        dot
                      >
                        {row.variance > 0 ? `+${row.variance}` : row.variance} ({row.status})
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
