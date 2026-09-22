import { ArrowUpRight } from 'lucide-react';

interface StatutoryRow {
  component: string;
  employee: string;
  employer: string;
  total: string;
}

const STATUTORY_DATA: StatutoryRow[] = [
  { component: 'EPF', employee: '₹ 3,12,440', employer: '₹ 3,12,440', total: '₹ 6,24,880' },
  { component: 'ESI', employee: '₹ 52,830', employer: '₹ 2,28,920', total: '₹ 2,81,750' },
  { component: 'TDS', employee: '₹ 1,45,320', employer: '-', total: '₹ 1,45,320' },
  { component: 'BOCW Cess', employee: '₹ 26,470', employer: '₹ 26,470', total: '₹ 52,940' },
];

export function PayrollStatutoryCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Statutory Contributions (Dec 2024)</h2>
        <a
          href="#statutory-details"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View Details</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-semibold">Component</th>
              <th className="pb-2 font-semibold">Employee</th>
              <th className="pb-2 font-semibold">Employer</th>
              <th className="pb-2 font-semibold text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {STATUTORY_DATA.map((row) => (
              <tr key={row.component} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2 font-semibold text-slate-900">{row.component}</td>
                <td className="py-2 text-slate-600 font-medium">{row.employee}</td>
                <td className="py-2 text-slate-600 font-medium">{row.employer}</td>
                <td className="py-2 font-bold text-slate-900 text-right">{row.total}</td>
              </tr>
            ))}
            {/* Highlighted Total Row */}
            <tr className="bg-emerald-50/70 border-t-2 border-emerald-200/80 font-bold text-slate-900 rounded-lg">
              <td className="py-2.5 px-2 font-black text-slate-900 rounded-l-lg">Total</td>
              <td className="py-2.5 px-2 text-slate-900 font-bold">₹ 5,36,060</td>
              <td className="py-2.5 px-2 text-slate-900 font-bold">₹ 5,67,830</td>
              <td className="py-2.5 px-2 text-emerald-700 font-black text-right rounded-r-lg">₹ 11,03,890</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
