import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Search, Shield, Activity, Users, Clock, Database, ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function AuditLogs() {
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit'],
    queryFn: () => apiClient<any[]>('/audit'),
    refetchInterval: autoRefresh ? 5000 : false
  });

  const filteredLogs = logs.filter((log: any) => {
    const matchesSearch = log.entity?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          log.userId?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate = dateRange ? log.timestamp?.startsWith(dateRange) : true;
    return matchesSearch && matchesDate;
  });

  const today = new Date().toISOString().split('T')[0];
  const todaysLogs = logs.filter((l: any) => l.timestamp?.startsWith(today));
  
  // Calculate most active user
  const userCounts = logs.reduce((acc: any, log: any) => {
    acc[log.userId] = (acc[log.userId] || 0) + 1;
    return acc;
  }, {});
  const mostActiveUser = Object.keys(userCounts).length 
    ? Object.keys(userCounts).reduce((a, b) => userCounts[a] > userCounts[b] ? a : b) 
    : 'N/A';

  const stats = {
    total: logs.length,
    today: todaysLogs.length,
    mostActiveUser
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE': return <Badge variant="success">CREATE</Badge>;
      case 'UPDATE': return <Badge variant="warning">UPDATE</Badge>;
      case 'DELETE': return <Badge variant="danger">DELETE</Badge>;
      default: return <Badge variant="info">{action}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Audit Logs</h1>
          <p className="text-sm text-slate-400 mt-1">Track and monitor all system data changes.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input 
              type="checkbox" 
              className="rounded bg-slate-800 border-slate-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh (5s)
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg"><Database size={24} /></div>
          <div><p className="text-sm text-slate-400">Total Logs</p><p className="text-2xl font-bold text-white">{stats.total}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-lg"><Activity size={24} /></div>
          <div><p className="text-sm text-slate-400">Today's Actions</p><p className="text-2xl font-bold text-white">{stats.today}</p></div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-lg"><Users size={24} /></div>
          <div><p className="text-sm text-slate-400">Most Active</p><p className="text-lg font-bold text-white truncate max-w-[150px]">{stats.mostActiveUser}</p></div>
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by entity type or user ID..."
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <input
          type="date"
          className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value)}
        />
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800/50">
              <tr>
                <th className="w-8 px-4 py-3"></th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Timestamp</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">User</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Action</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Entity</th>
                <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wider px-4 py-3">Entity ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3"></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-6 w-16 rounded-full" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                  </tr>
                ))
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState icon={<Shield size={24} />} title="No Audit Logs" description="No system changes match your search criteria." />
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log: any) => (
                  <React.Fragment key={log.id}>
                    <tr className="hover:bg-slate-800/50 cursor-pointer" onClick={() => toggleRow(log.id)}>
                      <td className="px-4 py-3 text-slate-500">
                        {expandedRows[log.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-300">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-slate-500" />
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-300 font-mono">{log.userId}</td>
                      <td className="px-4 py-3">{getActionBadge(log.action)}</td>
                      <td className="px-4 py-3 text-sm text-slate-300 font-medium">{log.entity}</td>
                      <td className="px-4 py-3 text-sm text-slate-400 font-mono">{log.entityId}</td>
                    </tr>
                    {expandedRows[log.id] && (
                      <tr className="bg-slate-950/50 border-b border-slate-800/50">
                        <td colSpan={6} className="px-8 py-4">
                          <div className="grid grid-cols-2 gap-4">
                            {log.oldValues && Object.keys(log.oldValues).length > 0 && (
                              <div>
                                <h4 className="text-xs font-semibold text-slate-400 uppercase mb-2">Previous State</h4>
                                <pre className="bg-slate-900 border border-slate-800 rounded p-3 text-xs text-red-400/90 font-mono overflow-auto max-h-48">
                                  {JSON.stringify(log.oldValues, null, 2)}
                                </pre>
                              </div>
                            )}
                            {log.newValues && Object.keys(log.newValues).length > 0 && (
                              <div className={!log.oldValues ? "col-span-2" : ""}>
                                <h4 className="text-xs font-semibold text-slate-400 uppercase mb-2">New State</h4>
                                <pre className="bg-slate-900 border border-slate-800 rounded p-3 text-xs text-emerald-400/90 font-mono overflow-auto max-h-48">
                                  {JSON.stringify(log.newValues, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
