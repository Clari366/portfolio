import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  DollarSign,
  FileText,
  PlayCircle,
  Calendar,
  AlertCircle,
  ShieldCheck,
  Receipt,
  Eye,
  FileSpreadsheet,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Drawer } from '../components/ui/Drawer';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { BOCWFormTModal } from '../components/compliance/BOCWFormTModal';

export function Payroll() {
  const queryClient = useQueryClient();
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [selectedRun, setSelectedRun] = useState<any | null>(null);
  const [bocwRunId, setBocwRunId] = useState<string | null>(null);

  const { data: runs = [], isLoading } = useQuery({
    queryKey: ['payrollRuns'],
    queryFn: async () => apiClient<any[]>('/payroll/runs'),
  });

  const { data: runDetail, isLoading: isLoadingRunDetail } = useQuery({
    queryKey: ['payrollRunDetail', selectedRun?.id],
    queryFn: async () => apiClient<any>(`/payroll/runs/${selectedRun.id}`),
    enabled: !!selectedRun?.id,
  });

  const generateMutation = useMutation({
    mutationFn: async (data: { periodStart: string; periodEnd: string }) => {
      return apiClient<any>('/payroll/runs', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payrollRuns'] });
    },
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (periodStart && periodEnd) {
      generateMutation.mutate({ periodStart, periodEnd });
    }
  };

  const setPresetCurrentMonth = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    setPeriodStart(firstDay);
    setPeriodEnd(lastDay);
  };

  const setPresetLastMonth = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
    setPeriodStart(firstDay);
    setPeriodEnd(lastDay);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Statutory Payroll Runs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Generate wage registers, verify OT hours, and compute EPF / ESIC statutory deductions.
          </p>
        </div>
      </div>

      {/* Stepper Pipeline Indicator */}
      <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-[10px]">
            1
          </span>
          <span className="font-semibold text-white">Period Range</span>
        </div>
        <span className="text-slate-600 hidden sm:inline">→</span>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 font-bold flex items-center justify-center text-[10px]">
            2
          </span>
          <span className="text-slate-300">Collect Verified Punches</span>
        </div>
        <span className="text-slate-600 hidden sm:inline">→</span>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 font-bold flex items-center justify-center text-[10px]">
            3
          </span>
          <span className="text-slate-300">Compute EPF / ESI</span>
        </div>
        <span className="text-slate-600 hidden sm:inline">→</span>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 font-bold flex items-center justify-center text-[10px]">
            4
          </span>
          <span className="text-slate-300">Lock & Payslip Export</span>
        </div>
      </div>

      {/* Run Payroll Generator Card */}
      <Card className="border-amber-200/80 bg-gradient-to-b from-amber-50/20 to-white">
        <CardHeader>
          <div className="flex items-center gap-2">
            <PlayCircle className="text-amber-600" size={20} />
            <CardTitle>Execute Wage Calculation Run</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={setPresetCurrentMonth}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 bg-amber-100/70 px-2.5 py-1 rounded-md transition-colors"
            >
              Current Month
            </button>
            <button
              type="button"
              onClick={setPresetLastMonth}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md transition-colors"
            >
              Previous Month
            </button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Period Start Date *
                </label>
                <div className="relative">
                  <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    required
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Period End Date *
                </label>
                <div className="relative">
                  <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    required
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Button
                type="submit"
                variant="primary"
                size="md"
                leftIcon={<DollarSign size={16} />}
                isLoading={generateMutation.isPending}
                disabled={!periodStart || !periodEnd}
              >
                Generate Payslips & Deductions
              </Button>

              {generateMutation.isError && (
                <span className="text-xs text-red-600 font-medium flex items-center gap-1">
                  <AlertCircle size={14} /> Failed to generate payroll run.
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Recent Payroll Runs */}
      <Card>
        <CardHeader>
          <CardTitle>Historical Payroll Calculation Runs</CardTitle>
          <span className="text-xs font-mono text-slate-500">
            {runs.length} Records
          </span>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : runs.length === 0 ? (
            <EmptyState
              icon={<FileText size={28} className="text-amber-500" />}
              title="No Payroll Runs Recorded"
              description="Select a wage cycle date range above and click 'Generate Payslips' to calculate workforce earnings."
            />
          ) : (
            <div className="space-y-3">
              {runs.map((run: any) => (
                <div
                  key={run.id}
                  onClick={() => setSelectedRun(run)}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50 cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                      <Receipt size={20} />
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-slate-900 font-mono">
                        Wage Period: {new Date(run.periodStart).toLocaleDateString()} —{' '}
                        {new Date(run.periodEnd).toLocaleDateString()}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Generated on {new Date(run.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={run.status === 'COMPLETED' ? 'success' : 'warning'}
                      size="sm"
                      dot
                    >
                      {run.status}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<FileSpreadsheet size={14} className="text-emerald-600" />}
                      className="border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBocwRunId(run.id);
                      }}
                    >
                      Form T Slips
                    </Button>
                    <Button variant="ghost" size="sm" rightIcon={<Eye size={14} />}>
                      Inspect Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payslip Inspection Drawer */}
      <Drawer
        isOpen={!!selectedRun}
        onClose={() => setSelectedRun(null)}
        title="Payroll Run Breakdown & Disbursable Muster"
        subtitle={
          selectedRun
            ? `Period: ${new Date(selectedRun.periodStart).toLocaleDateString()} to ${new Date(selectedRun.periodEnd).toLocaleDateString()}`
            : ''
        }
        width="xl"
      >
        {selectedRun && (
          <div className="space-y-6">
            {/* Top Stat Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Run Status</span>
                <div className="mt-1">
                  <Badge variant={selectedRun.status === 'COMPLETED' ? 'success' : 'warning'}>
                    {selectedRun.status}
                  </Badge>
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Workers</span>
                <p className="font-mono font-bold text-slate-900 text-base mt-0.5">
                  {runDetail?.payslips?.length ?? '...'}
                </p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Gross</span>
                <p className="font-mono font-bold text-slate-900 text-base mt-0.5">
                  ₹{(runDetail?.payslips || []).reduce((acc: number, p: any) => acc + (p.grossPay || 0), 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-emerald-700">Disbursable Net</span>
                <p className="font-mono font-bold text-emerald-900 text-base mt-0.5">
                  ₹{(runDetail?.payslips || []).reduce((acc: number, p: any) => acc + (p.netPay || 0), 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Statutory Compliance Bar */}
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-emerald-600" />
                  Statutory BOCW Form T Register
                </h4>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Server-side wage calculation with zero client drift. Includes EPF (12%) and ESIC (0.75%).
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<FileSpreadsheet size={14} />}
                onClick={() => setBocwRunId(selectedRun.id)}
              >
                View Form T Register
              </Button>
            </div>

            {/* Individual Worker Payslips */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Itemized Employee Wage Register
              </h4>

              {isLoadingRunDetail ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : !runDetail?.payslips || runDetail.payslips.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No employee payslips generated for this run.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Employee</th>
                        <th className="px-3 py-2.5 text-right">Base Pay</th>
                        <th className="px-3 py-2.5 text-right">OT Pay</th>
                        <th className="px-3 py-2.5 text-right">Deductions</th>
                        <th className="px-3 py-2.5 text-right">Net Pay</th>
                        <th className="px-3 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {runDetail.payslips.map((p: any) => {
                        const statutoryDed = (p.epfEmployee || 0) + (p.esiEmployee || 0) + (p.professionalTax || 0) + (p.leaveDeductions || 0);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900">
                                {p.employee?.firstName} {p.employee?.lastName}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {p.employee?.code} • {p.employee?.trade || p.employee?.designation || 'Worker'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-medium text-slate-700">
                              ₹{Math.round(p.basePay || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-medium text-emerald-700">
                              {p.overtimePay > 0 ? `+₹${Math.round(p.overtimePay).toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-medium text-rose-600">
                              {statutoryDed > 0 ? `-₹${Math.round(statutoryDed).toLocaleString('en-IN')}` : '₹0'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              ₹{Math.round(p.netPay || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <Badge variant={p.status === 'PAID' ? 'success' : 'neutral'} size="sm">
                                {p.status}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <ShieldCheck size={16} className="text-emerald-600" />
                <span>Zero Drift Statutory Guarantee</span>
              </div>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                Adheres strictly to ADR-006: worked days, half-days, approved leaves, and overtime hours are computed exclusively on the server from raw biometric punches without client-side drift.
              </p>
            </div>
          </div>
        )}
      </Drawer>

      {/* Statutory BOCW Form T Modal */}
      <BOCWFormTModal
        runId={bocwRunId}
        isOpen={!!bocwRunId}
        onClose={() => setBocwRunId(null)}
      />
    </div>
  );
}
