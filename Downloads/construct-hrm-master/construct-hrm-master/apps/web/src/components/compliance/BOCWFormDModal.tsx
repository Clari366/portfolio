import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import {
  Printer,
  Download,
  Calendar,
  AlertCircle,
  FileCheck2,
  Users,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

interface BOCWFormDModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BOCWFormDModal({ isOpen, onClose }: BOCWFormDModalProps) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const { data, isLoading, error } = useQuery({
    queryKey: ['bocw-form-d', selectedMonth, selectedYear],
    queryFn: async () => {
      return apiClient<any>(
        `/attendance/bocw/form-d?month=${selectedMonth}&year=${selectedYear}`
      );
    },
    enabled: isOpen,
  });

  const handleDownloadCSV = () => {
    if (!data?.csv) return;
    const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `BOCW_Form_D_Muster_Roll_${selectedYear}_${String(selectedMonth).padStart(2, '0')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const daysInMonth = data?.daysInMonth || 30;
  const dayColumns = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const records = data?.records || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="BOCW Statutory Form D (Muster Roll Register)"
      description="Indian Building & Other Construction Workers Act [Rule 241(1)(a)] Monthly Attendance Register"
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Action & Filter Controls */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Calendar size={15} className="text-amber-600" />
            <span>Select Period:</span>
            <select
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 outline-none"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
            >
              {[
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
              ].map((m, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>

            <select
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 outline-none"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
            >
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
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
              disabled={isLoading || records.length === 0}
              leftIcon={<Printer size={14} />}
            >
              Print / Save PDF
            </Button>
          </div>
        </div>

        {/* Statutory Header info for inspection */}
        <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs text-slate-800 flex items-start gap-2.5">
          <FileCheck2 size={18} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h4 className="font-bold text-amber-950">
              FORM D — MUSTER ROLL [Rule 241 (1) (a)]
            </h4>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              Prescribed under the Building and Other Construction Workers (Regulation of Employment and Conditions of Service) Central Rules, 1998. Maintained monthly at construction sites for labor officer audits.
            </p>
          </div>
        </div>

        {/* Error or Loading */}
        {isLoading ? (
          <div className="space-y-2 py-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>Failed to load statutory Form D records. Please verify server connection.</span>
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl">
            <Users size={24} className="mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              No workers registered or muster recorded for this period.
            </p>
          </div>
        ) : (
          /* Printable & Scrollable Matrix Container */
          <div className="print-section">
            {/* Print Only Header */}
            <div className="hidden print:block mb-4 text-center border-b pb-3 text-black">
              <h2 className="text-base font-bold uppercase">
                FORM D - MUSTER ROLL
              </h2>
              <p className="text-xs">
                [See Rule 241(1)(a) of Building and Other Construction Workers (RECS) Central Rules, 1998]
              </p>
              <div className="flex justify-between text-xs mt-2">
                <span><strong>Establishment:</strong> MSME Construction Infra Ltd.</span>
                <span><strong>Period:</strong> {selectedMonth}/{selectedYear}</span>
                <span><strong>Total Registered Workers:</strong> {records.length}</span>
              </div>
            </div>

            <div className="border border-slate-300 rounded-xl overflow-x-auto max-h-[440px] shadow-2xs">
              <table className="min-w-full divide-y divide-slate-200 text-[11px] text-left border-collapse">
                <thead className="bg-slate-100/90 text-slate-700 font-bold sticky top-0 z-10">
                  <tr>
                    <th className="px-2.5 py-2 border-r border-slate-300 w-10 text-center">#</th>
                    <th className="px-3 py-2 border-r border-slate-300 w-24">Worker Code</th>
                    <th className="px-3 py-2 border-r border-slate-300 min-w-[130px]">Worker Name</th>
                    <th className="px-2.5 py-2 border-r border-slate-300 min-w-[100px]">Trade / Designation</th>
                    <th className="px-2.5 py-2 border-r border-slate-300 min-w-[100px]">Contractor</th>
                    {dayColumns.map((d) => (
                      <th
                        key={d}
                        className="px-1.5 py-2 border-r border-slate-200 text-center w-6 font-mono text-[10px]"
                      >
                        {d}
                      </th>
                    ))}
                    <th className="px-2.5 py-2 border-r border-slate-300 text-center font-bold bg-amber-50 text-amber-900 w-16">
                      Total Days
                    </th>
                    <th className="px-2.5 py-2 text-center font-bold bg-blue-50 text-blue-900 w-16">
                      OT Hrs
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-sans">
                  {records.map((rec: any, idx: number) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80">
                      <td className="px-2 py-1.5 text-center border-r border-slate-200 font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 font-mono font-semibold text-slate-800">
                        {rec.code}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                        {rec.name}
                      </td>
                      <td className="px-2.5 py-1.5 border-r border-slate-200 text-slate-700 whitespace-nowrap">
                        {rec.trade}
                      </td>
                      <td className="px-2.5 py-1.5 border-r border-slate-200 text-slate-600 text-[10px] whitespace-nowrap">
                        {rec.contractor}
                      </td>
                      {dayColumns.map((d) => {
                        const status = rec.attendance?.[d] || 'A';
                        const isPresent = status === 'P';
                        return (
                          <td
                            key={d}
                            className={`px-1 py-1.5 border-r border-slate-200 text-center font-mono text-[10px] font-bold ${
                              isPresent
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'text-slate-300'
                            }`}
                          >
                            {status}
                          </td>
                        );
                      })}
                      <td className="px-2 py-1.5 border-r border-slate-200 text-center font-mono font-bold bg-amber-50/70 text-slate-900">
                        {rec.totalPresent}
                      </td>
                      <td className="px-2 py-1.5 text-center font-mono font-bold bg-blue-50/70 text-blue-900">
                        {rec.totalOvertimeHours || 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
