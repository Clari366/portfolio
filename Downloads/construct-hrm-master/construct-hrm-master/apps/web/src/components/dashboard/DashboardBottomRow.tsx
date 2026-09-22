import { Link } from 'react-router-dom';
import {
  UserPlus,
  Building2,
  DollarSign,
  FileText,
  Megaphone,
  UploadCloud,
  Shield,
  ArrowRight,
} from 'lucide-react';

export function DashboardBottomRow() {
  const quickActions = [
    { label: 'Add Employee', icon: UserPlus, to: '/employees', bg: 'bg-blue-50 text-blue-600 hover:bg-blue-100/80 border-blue-100' },
    { label: 'Create Project', icon: Building2, to: '/projects', bg: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100/80 border-emerald-100' },
    { label: 'Run Payroll', icon: DollarSign, to: '/payroll', bg: 'bg-purple-50 text-purple-600 hover:bg-purple-100/80 border-purple-100' },
    { label: 'Generate Report', icon: FileText, to: '/reports', bg: 'bg-orange-50 text-orange-600 hover:bg-orange-100/80 border-orange-100' },
    { label: 'Post Announcement', icon: Megaphone, to: '/notifications', bg: 'bg-cyan-50 text-cyan-600 hover:bg-cyan-100/80 border-cyan-100' },
    { label: 'Upload Document', icon: UploadCloud, to: '/documents', bg: 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100/80 border-indigo-100' },
  ];

  const scheduleEvents = [
    { time: '08:00 AM', title: 'Site Meeting', location: 'Green Heights - Tower A', dotColor: 'bg-blue-600' },
    { time: '10:00 AM', title: 'Safety Inspection', location: 'City Mall - Site B', dotColor: 'bg-cyan-500' },
    { time: '01:00 PM', title: 'Contractor Review', location: 'Office Complex', dotColor: 'bg-emerald-500' },
    { time: '03:00 PM', title: 'Project Progress Review', location: 'Riverside Villas', dotColor: 'bg-purple-500' },
    { time: '05:00 PM', title: 'HR Team Meeting', location: 'Head Office', dotColor: 'bg-amber-500' },
  ];

  const expiringDocs = [
    { name: 'Ravi Kumar', type: 'Aadhaar', expiry: '25 Dec 2024', daysLeft: 15, status: 'Expiring' },
    { name: 'Shyam Lal', type: 'ESIC', expiry: '28 Dec 2024', daysLeft: 18, status: 'Expiring' },
    { name: 'Sai Labour Services', type: 'Contractor License', expiry: '10 Jan 2025', daysLeft: 30, status: 'Valid' },
    { name: 'Ramesh Singh', type: 'Safety Training', expiry: '12 Jan 2025', daysLeft: 32, status: 'Valid' },
    { name: 'Kiran Rao', type: 'Medical Fitness', expiry: '18 Jan 2025', daysLeft: 38, status: 'Valid' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Quick Actions */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight pb-3 border-b border-slate-100">
          Quick Actions
        </h3>
        <div className="grid grid-cols-3 gap-2.5 pt-3 flex-1">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all duration-200 group ${action.bg}`}
            >
              <action.icon size={20} className="mb-1.5 transition-transform group-hover:scale-110" />
              <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                {action.label}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* 2. Upcoming Schedule */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Upcoming Schedule</h3>
          <Link to="/shifts" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
            View All →
          </Link>
        </div>

        <div className="relative pl-2 pt-3 space-y-3 flex-1">
          {/* Vertical connecting line */}
          <div className="absolute left-[3.75rem] top-4 bottom-4 w-px bg-slate-200" />

          {scheduleEvents.map((evt) => (
            <div key={evt.time} className="flex items-start gap-3 relative z-10 text-xs">
              <span className="font-mono text-slate-400 w-14 shrink-0 font-medium text-[10.5px] pt-0.5">
                {evt.time}
              </span>
              <span className={`w-2.5 h-2.5 rounded-full ${evt.dotColor} shrink-0 ring-4 ring-white mt-1`} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 truncate leading-tight">{evt.title}</p>
                <p className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">{evt.location}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Expiring Documents & Certifications */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 tracking-tight truncate">
            Expiring Documents & Certifications
          </h3>
          <Link to="/documents" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline shrink-0 pl-1">
            View All →
          </Link>
        </div>

        <div className="overflow-x-auto pt-2 flex-1">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                <th className="pb-2 font-semibold">Name</th>
                <th className="pb-2 font-semibold">Type</th>
                <th className="pb-2 font-semibold">Expiry Date</th>
                <th className="pb-2 font-semibold text-center">Days Left</th>
                <th className="pb-2 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expiringDocs.map((doc) => (
                <tr key={doc.name} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2 font-semibold text-slate-900 max-w-[85px] truncate">{doc.name}</td>
                  <td className="py-2 text-slate-600 truncate">{doc.type}</td>
                  <td className="py-2 text-slate-500 font-mono text-[11px] whitespace-nowrap">{doc.expiry}</td>
                  <td className={`py-2 text-center font-bold font-mono ${doc.daysLeft <= 20 ? 'text-rose-600' : 'text-slate-700'}`}>
                    {doc.daysLeft}
                  </td>
                  <td className="py-2 text-right">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        doc.status === 'Expiring'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Split Safety & Productive Teams Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-row">
        {/* Left Half: Photograph of Construction Site with Cranes */}
        <div 
          className="w-5/12 bg-cover bg-center shrink-0 min-h-[180px]"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=800&auto=format&fit=crop')`,
          }}
        />

        {/* Right Half: Headline, Copy & Action Button */}
        <div className="w-7/12 p-4 flex flex-col justify-between bg-gradient-to-br from-white to-blue-50/40">
          <div>
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-2 shadow-xs">
              <Shield size={16} />
            </div>
            <h4 className="text-sm font-extrabold text-slate-900 leading-snug tracking-tight">
              Safer Sites<br />
              Productive Teams<br />
              Stronger Tomorrow
            </h4>
            <p className="text-[10.5px] text-slate-500 mt-1 leading-tight">
              Empower your workforce with technology.
            </p>
          </div>

          <div className="pt-3">
            <Link
              to="/compliance"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <span>View Reports</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
