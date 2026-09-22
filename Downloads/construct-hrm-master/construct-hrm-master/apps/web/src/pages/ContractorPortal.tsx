import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  Truck,
  Users,
  CalendarCheck,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';

export function ContractorPortal() {
  const todayStr = new Date().toISOString().split('T')[0];

  // Scoped employees query returns only this contractor's workers
  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['contractor-workers'],
    queryFn: async () => apiClient<any[]>('/employees'),
  });

  // Daily attendance
  const { data: attendanceList = [] } = useQuery({
    queryKey: ['attendance', todayStr],
    queryFn: async () => apiClient<any[]>(`/attendance/daily?date=${todayStr}`),
  });

  const workersWithAttendance = workers.map((w: any) => {
    const att = attendanceList.find((a: any) => a.employeeId === w.id);
    return {
      ...w,
      attendance: att,
      status: att?.status || 'SCHEDULED',
    };
  });

  const presentCount = workersWithAttendance.filter((w) => w.status === 'PRESENT' || w.status === 'LATE').length;
  const totalRate = workers.reduce((acc: number, w: any) => acc + (w.dailyRate || 650), 0);
  const estimatedDailyBilling = presentCount * (totalRate / (workers.length || 1));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-cyan-950 via-slate-900 to-slate-900 border border-cyan-900/40 p-6 rounded-2xl text-white shadow-md">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold mb-2 border border-cyan-500/30">
            <Truck size={13} />
            <span>Labour Vendor Portal</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">Contractor Workforce & Timesheets</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Real-time tracking of deployed workers, verified daily attendance, and billable muster summary.
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">Authorized Vendor</p>
          <p className="text-sm font-bold text-cyan-300">Sai Labour Contracting Services</p>
          <span className="text-[11px] text-emerald-400">● Compliance Verified</span>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Deployed Workers</p>
              <p className="text-2xl font-bold text-white mt-1">{workers.length}</p>
              <p className="text-xs text-slate-400 mt-1">Across 2 client construction sites</p>
            </div>
            <div className="p-3 bg-cyan-500/15 text-cyan-400 rounded-xl border border-cyan-500/20">
              <Users size={22} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Today's Verified Turnout</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {presentCount} <span className="text-sm font-normal text-slate-400">/ {workers.length} on-site</span>
              </p>
              <p className="text-xs text-slate-400 mt-1">Gate biometric punches confirmed</p>
            </div>
            <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl border border-emerald-500/20">
              <CalendarCheck size={22} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Estimated Day Billing</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                ₹{Math.round(estimatedDailyBilling).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-400 mt-1">Based on approved muster turnout</p>
            </div>
            <div className="p-3 bg-amber-500/15 text-amber-400 rounded-xl border border-amber-500/20">
              <IndianRupee size={22} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Deployed Workforce Table */}
      <Card className="bg-slate-900/60 border-slate-800">
        <CardHeader className="border-b border-slate-800 pb-4">
          <CardTitle className="text-base text-white">Contracted Workforce Deployment</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3">Worker Name</th>
                  <th className="px-5 py-3">Trade / Skill</th>
                  <th className="px-5 py-3">Daily Wage Rate</th>
                  <th className="px-5 py-3">KYC / Aadhar</th>
                  <th className="px-5 py-3">Today's Gate Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                      Loading workforce data...
                    </td>
                  </tr>
                ) : workersWithAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                      No workers found for your vendor account.
                    </td>
                  </tr>
                ) : (
                  workersWithAttendance.map((w: any) => (
                    <tr key={w.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-white">
                        <p className="font-semibold text-white">
                          {w.firstName} {w.lastName}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">{w.code}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-300">{w.trade?.name || 'Mason / Helper'}</td>
                      <td className="px-5 py-3.5 font-semibold text-white">₹{w.dailyRate}/day</td>
                      <td className="px-5 py-3.5 font-mono text-slate-400">
                        {w.aadharNumber ? (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <ShieldCheck size={12} />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="text-amber-400">Pending upload</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            w.status === 'PRESENT'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : w.status === 'LATE'
                              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
