import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  FileText,
  ShieldAlert,
  Award,
  Search,
  CheckCircle2,
  Calendar,
  HardHat,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Documents() {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'DOCUMENT' | 'TRAINING'>('ALL');

  const { data: expiring = { expiringDocuments: [], expiringTraining: [] }, isLoading } = useQuery({
    queryKey: ['expiringDocuments'],
    queryFn: async () => {
      return apiClient<any>('/documents/expiring');
    },
  });

  const allExpiring = [
    ...(expiring.expiringDocuments || []).map((d: any) => ({
      ...d,
      itemType: 'DOCUMENT',
      name: d.type || 'Identity / Medical Document',
    })),
    ...(expiring.expiringTraining || []).map((t: any) => ({
      ...t,
      itemType: 'TRAINING',
      name: t.name || 'Safety Induction / Training',
    })),
  ].sort(
    (a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
  );

  const filteredItems = allExpiring.filter((item: any) => {
    const matchesCategory = categoryFilter === 'ALL' || item.itemType === categoryFilter;
    const workerName = `${item.employee?.firstName || ''} ${item.employee?.lastName || ''}`.toLowerCase();
    const matchesSearch =
      workerName.includes(searchTerm.toLowerCase()) ||
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.employee?.code && item.employee.code.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesCategory && matchesSearch;
  });

  const getDaysRemaining = (expiryDate: string) => {
    const diff = new Date(expiryDate).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Compliance & Document Expiry Vault
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track expiring KYC identity cards, fitness certificates, and safety training authorizations.
          </p>
        </div>
      </div>

      {/* Critical Alert Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 flex items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0 shadow-xs">
            <ShieldAlert size={22} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Statutory Expirations Radar
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              <strong>{allExpiring.length} credentials</strong> require employer or worker renewal action within 30 days.
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by worker or certificate name..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-white transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              categoryFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Items ({allExpiring.length})
          </button>
          <button
            onClick={() => setCategoryFilter('DOCUMENT')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              categoryFilter === 'DOCUMENT'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            KYC Docs ({expiring.expiringDocuments?.length || 0})
          </button>
          <button
            onClick={() => setCategoryFilter('TRAINING')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              categoryFilter === 'TRAINING'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Safety Certs ({expiring.expiringTraining?.length || 0})
          </button>
        </div>
      </div>

      {/* Items List */}
      <Card>
        <CardHeader>
          <CardTitle>Expiring Credentials Queue</CardTitle>
          <span className="text-xs font-mono text-slate-500">
            Threshold: 30 Days Window
          </span>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={28} className="text-emerald-500" />}
              title="Workforce 100% Compliant"
              description="No identity cards or safety training certifications are expiring within the active window."
            />
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item: any) => {
                const daysRemaining = getDaysRemaining(item.expiryDate);
                const isCritical = daysRemaining <= 7;

                return (
                  <div
                    key={`${item.itemType}-${item.id}`}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isCritical
                        ? 'bg-red-50/40 border-red-200'
                        : 'bg-white border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          item.itemType === 'DOCUMENT'
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-purple-50 text-purple-600'
                        }`}
                      >
                        {item.itemType === 'DOCUMENT' ? (
                          <FileText size={20} />
                        ) : (
                          <Award size={20} />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{item.name}</h4>
                          <Badge
                            variant={item.itemType === 'DOCUMENT' ? 'info' : 'orange'}
                            size="sm"
                          >
                            {item.itemType === 'DOCUMENT' ? 'Identity Document' : 'Safety Induction'}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <HardHat size={12} className="text-slate-400" />
                            {item.employee?.firstName} {item.employee?.lastName}
                          </span>
                          <span>•</span>
                          <span className="font-mono">{item.employee?.code}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1 font-mono">
                            <Calendar size={12} className="text-slate-400" />
                            Expires: {new Date(item.expiryDate).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <Badge
                        variant={isCritical ? 'danger' : 'warning'}
                        size="md"
                        dot
                      >
                        {daysRemaining <= 0
                          ? 'Expired'
                          : `${daysRemaining} days left`}
                      </Badge>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => alert(`Renewal notification dispatched for ${item.name}`)}
                      >
                        Request Renewal
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
