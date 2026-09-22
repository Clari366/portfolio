import { Link } from 'react-router-dom';

interface ExpiryRow {
  name: string;
  document: string;
  expiryDate: string;
  daysLeft: number;
}

const defaultExpiries: ExpiryRow[] = [
  { name: 'Ravi Kumar', document: 'Safety Training', expiryDate: '15 Dec 2024', daysLeft: 5 },
  { name: 'Shyam Lal', document: 'ESIC', expiryDate: '28 Dec 2024', daysLeft: 18 },
  { name: 'Salim Khan', document: 'Contract License', expiryDate: '10 Jan 2025', daysLeft: 31 },
  { name: 'Priya Nair', document: 'Medical Fitness', expiryDate: '12 Jan 2025', daysLeft: 33 },
  { name: 'Deepa Yadav', document: 'PPE Certification', expiryDate: '18 Jan 2025', daysLeft: 39 },
];

export function HrDocumentExpiryCard() {
  const getBadgeStyle = (days: number) => {
    if (days <= 7) return 'bg-rose-100 text-rose-700 font-bold';
    if (days <= 20) return 'bg-amber-100 text-amber-700 font-bold';
    if (days <= 31) return 'bg-yellow-100 text-yellow-800 font-bold';
    return 'bg-emerald-100 text-emerald-700 font-bold';
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">Document Expiry Alerts</h3>
        <Link to="/documents" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          View all →
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="pb-2.5 font-semibold">Name</th>
              <th className="pb-2.5 font-semibold">Document</th>
              <th className="pb-2.5 font-semibold">Expiry Date</th>
              <th className="pb-2.5 font-semibold text-right">Days Left</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {defaultExpiries.map((row) => (
              <tr key={row.name + row.document} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 font-semibold text-slate-900 truncate">{row.name}</td>
                <td className="py-2.5 text-slate-600 truncate font-medium">{row.document}</td>
                <td className="py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                  {row.expiryDate}
                </td>
                <td className="py-2.5 text-right">
                  <span className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-[11px] font-mono ${getBadgeStyle(row.daysLeft)}`}>
                    {row.daysLeft}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
