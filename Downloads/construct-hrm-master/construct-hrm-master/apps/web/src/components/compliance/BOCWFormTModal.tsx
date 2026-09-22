import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import {
  Printer,
  Download,
  Receipt,
  AlertCircle,
  FileCheck2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

interface BOCWFormTModalProps {
  runId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function BOCWFormTModal({ runId, isOpen, onClose }: BOCWFormTModalProps) {
  const [viewMode, setViewMode] = useState<'REGISTER' | 'SLIPS'>('REGISTER');

  const { data, isLoading, error } = useQuery({
    queryKey: ['bocw-form-t', runId],
    queryFn: async () => {
      if (!runId) return null;
      return apiClient<any>(`/payroll/bocw/form-t/${runId}`);
    },
    enabled: isOpen && !!runId,
  });

  const handleDownloadCSV = () => {
    if (!data?.csv) return;
    const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `BOCW_Form_T_Wage_Register_${data.payrollRunId || 'run'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const wageSlips = data?.wageSlips || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="BOCW Statutory Form T (Wage Register & Slips)"
      description="Indian Building & Other Construction Workers Act [Rule 241(1)(a)] Statutory Wage Register"
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Action Controls */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('REGISTER')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'REGISTER'
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Wage Register (Master)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SLIPS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'SLIPS'
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Individual Wage Slips
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadCSV}
              disabled={isLoading || !data?.csv}
              leftIcon={<Download size={14} />}
            >
              Export Excel (CSV)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePrint}
              disabled={isLoading || wageSlips.length === 0}
              leftIcon={<Printer size={14} />}
            >
              Print / Save PDF
            </Button>
          </div>
        </div>

        {/* Statutory Legal Banner */}
        <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs text-slate-800 flex items-start gap-2.5">
          <FileCheck2 size={18} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h4 className="font-bold text-amber-950">
              FORM T — REGISTER OF WAGES & WAGE SLIP [Rule 241 (1) (a)]
            </h4>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              Mandatory wage sheet showing basic daily rate, attendance days, overtime, and statutory deductions: EPF @ 12%, ESI @ 0.75%, and Professional Tax.
            </p>
          </div>
        </div>

        {/* Period Details */}
        {data && (
          <div className="flex flex-wrap items-center justify-between text-xs px-2 text-slate-600">
            <span>
              <strong>Cycle Period:</strong> {new Date(data.periodStart).toLocaleDateString()} — {new Date(data.periodEnd).toLocaleDateString()}
            </span>
            <span>
              <strong>Total Slips:</strong> {wageSlips.length} workers
            </span>
          </div>
        )}

        {/* Loading / Error States */}
        {isLoading ? (
          <div className="space-y-2 py-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>Failed to load statutory Form T wage records. Please try again.</span>
          </div>
        ) : wageSlips.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl">
            <Receipt size={24} className="mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              No payslips found for this calculation run.
            </p>
          </div>
        ) : viewMode === 'REGISTER' ? (
          /* Master Wage Register Table */
          <div className="border border-slate-300 rounded-xl overflow-x-auto max-h-[440px] shadow-2xs">
            <table className="min-w-full divide-y divide-slate-200 text-[11px] text-left border-collapse">
              <thead className="bg-slate-100/90 text-slate-700 font-bold sticky top-0 z-10">
                <tr>
                  <th className="px-2.5 py-2 border-r border-slate-300 w-10 text-center">#</th>
                  <th className="px-3 py-2 border-r border-slate-300">Code & Name</th>
                  <th className="px-2.5 py-2 border-r border-slate-300">Trade / KYC</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-center">Days</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right">Rate</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right">Gross (₹)</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right text-rose-700">EPF 12%</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right text-rose-700">ESI 0.75%</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right text-rose-700">PT</th>
                  <th className="px-2.5 py-2 border-r border-slate-300 text-right font-bold text-rose-900 bg-rose-50/70">
                    Total Ded.
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-emerald-900 bg-emerald-50/80">
                    Net Pay (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white font-sans">
                {wageSlips.map((slip: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{slip.employeeName}</div>
                      <div className="font-mono text-[10px] text-slate-500">{slip.employeeCode}</div>
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 whitespace-nowrap">
                      <div className="text-slate-800 font-medium">{slip.trade}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        UAN: {slip.uanNumber || 'N/A'}
                      </div>
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-center font-mono font-bold text-slate-800">
                      {slip.daysWorked}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono text-slate-700">
                      ₹{slip.dailyRate}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono font-semibold text-slate-900">
                      ₹{slip.totalGross.toLocaleString('en-IN')}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono text-rose-700">
                      ₹{slip.epfDeduction}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono text-rose-700">
                      ₹{slip.esiDeduction}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono text-rose-700">
                      ₹{slip.professionalTax}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-mono font-bold text-rose-800 bg-rose-50/50">
                      ₹{slip.totalDeductions.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono font-extrabold text-emerald-800 bg-emerald-50/60">
                      ₹{slip.netPayable.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Individual Printable Wage Slips Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
            {wageSlips.map((slip: any, idx: number) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-300 bg-white shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between border-b pb-2 border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-amber-700 tracking-wider">
                      FORM T - WAGE SLIP
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">{slip.employeeName}</h4>
                    <p className="text-[11px] font-mono text-slate-500">ID: {slip.employeeCode} | {slip.trade}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Days Worked</span>
                    <span className="text-sm font-extrabold text-slate-900 font-mono">
                      {slip.daysWorked} Days
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-500 block">Gross Earnings</span>
                    <span className="font-mono font-bold text-slate-800">
                      ₹{slip.totalGross.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="bg-rose-50 p-2 rounded-lg border border-rose-100">
                    <span className="text-[10px] text-rose-600 block">Deductions (EPF/ESI/PT)</span>
                    <span className="font-mono font-bold text-rose-700">
                      -₹{slip.totalDeductions.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-950">Net Disbursable Pay:</span>
                  <span className="font-mono font-extrabold text-emerald-700 text-sm">
                    ₹{slip.netPayable.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
