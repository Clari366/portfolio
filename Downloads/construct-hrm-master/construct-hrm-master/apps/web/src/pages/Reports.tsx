import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  FileSpreadsheet,
  Download,
  Search,
  Users,
  Clock,
  Calendar,
  AlertTriangle,
  FileCheck,
  RefreshCw,
} from 'lucide-react';

type ReportCategory = 'workforce' | 'attendance' | 'leave' | 'overtime' | 'payroll' | 'safety';

export function Reports() {
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory>('workforce');
  const [searchTerm, setSearchTerm] = useState('');

  const categories: {
    key: ReportCategory;
    label: string;
    description: string;
    icon: any;
    color: string;
  }[] = [
    {
      key: 'workforce',
      label: 'Workforce Master',
      description: 'Full employee and contractor worker directory with trades and deployment',
      icon: Users,
      color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    },
    {
      key: 'attendance',
      label: 'Attendance Register',
      description: 'Daily biometric turnout, punch times, and hours worked on site',
      icon: Clock,
      color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      key: 'leave',
      label: 'Leave Applications',
      description: 'Paid/unpaid leaves, approval trail, and leave balances',
      icon: Calendar,
      color: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
    },
    {
      key: 'overtime',
      label: 'Overtime Register',
      description: 'Supervisor & HR approved extra hours with 2x multiplier wage pay',
      icon: Clock,
      color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    },
    {
      key: 'payroll',
      label: 'Payroll & BOCW Form T',
      description: 'Gross/net wages, statutory deductions (PF, ESIC, PT, LWF)',
      icon: FileSpreadsheet,
      color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      key: 'safety',
      label: 'Safety & EHS Log',
      description: 'Site hazard inspections, incident logs, and toolbox talk records',
      icon: AlertTriangle,
      color: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
    },
  ];

  const {
    data: reportResult,
    isLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['report-data', selectedCategory],
    queryFn: () => apiClient<any>(`/organizations/reports/${selectedCategory}`),
  });

  const rawData: any[] = reportResult?.data || [];

  // Filter rows by searchTerm across all values
  const filteredData = rawData.filter((row) => {
    if (!searchTerm) return true;
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(searchTerm.toLowerCase()),
    );
  });

  const columns = rawData.length > 0 ? Object.keys(rawData[0]) : [];

  // Export to CSV generator
  const exportToCsv = () => {
    if (filteredData.length === 0) return;

    const headers = Object.keys(filteredData[0]);
    const csvRows: string[] = [];

    // Header row
    csvRows.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','));

    // Data rows
    filteredData.forEach((row) => {
      const values = headers.map((header) => {
        const val = row[header] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      });
      csvRows.push(values.join(','));
    });

    const csvBlob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(csvBlob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `ConstructHRM_${selectedCategory}_report_${new Date().toISOString().split('T')[0]}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2.5">
            <FileSpreadsheet className="text-amber-500" size={26} />
            Reports & Compliance Registers
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Generate, filter, and export statutory construction workforce registers (BOCW, CLRA, Form T, EHS)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isLoading || isFetching}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin text-amber-400' : ''} />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportToCsv}
            disabled={filteredData.length === 0}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Download size={15} />
            Export CSV ({filteredData.length})
          </button>
        </div>
      </div>

      {/* Category Tabs Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {categories.map((c) => {
          const Icon = c.icon;
          const isSelected = selectedCategory === c.key;
          return (
            <button
              key={c.key}
              onClick={() => {
                setSelectedCategory(c.key);
                setSearchTerm('');
              }}
              className={`p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-slate-800 border-amber-500 ring-1 ring-amber-500/40 shadow-xs'
                  : 'bg-slate-900 border-slate-800 hover:bg-slate-800/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`p-1.5 rounded-lg border ${c.color}`}>
                  <Icon size={16} />
                </span>
                <span
                  className={`text-xs font-bold truncate ${
                    isSelected ? 'text-white' : 'text-slate-300'
                  }`}
                >
                  {c.label}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                {c.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Report Data Card */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden space-y-3 p-4">
        {/* Subheader: Filter + Row Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              placeholder={`Search in ${selectedCategory} records...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              Showing <strong className="text-white">{filteredData.length}</strong> of{' '}
              <strong className="text-white">{rawData.length}</strong> records
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="text-[11px] text-slate-500 font-mono">
              Category: {selectedCategory.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="py-16 text-center text-slate-500 text-xs">
              <RefreshCw size={20} className="animate-spin mx-auto mb-2 text-amber-500" />
              Loading statutory report records...
            </div>
          ) : filteredData.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">
              <FileCheck size={28} className="mx-auto mb-2 text-slate-600" />
              No records found matching your filter criteria.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-800/60 text-slate-400 border-b border-slate-700">
                  {columns.map((col) => (
                    <th key={col} className="py-2.5 px-3 font-semibold uppercase tracking-wider text-[10px]">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                    {columns.map((col) => {
                      const val = row[col];
                      const isStatus = col.toLowerCase().includes('status');
                      return (
                        <td key={col} className="py-2 px-3 text-slate-200">
                          {isStatus ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                val === 'ACTIVE' || val === 'APPROVED' || val === 'PRESENT'
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : val === 'PENDING' || val === 'OPEN'
                                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {String(val)}
                            </span>
                          ) : (
                            <span className={typeof val === 'number' ? 'font-mono text-slate-300' : ''}>
                              {val !== null && val !== undefined ? String(val) : '—'}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
