import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  AlertTriangle,
  FileCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function Exceptions() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('PENDING');

  const { data: exceptions = [], isLoading } = useQuery({
    queryKey: ['exceptions', filter],
    queryFn: async () => {
      const statusParam = filter === 'ALL' ? '' : `?status=${filter}`;
      return apiClient<any[]>(`/exceptions${statusParam}`);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes: string }) => {
      return apiClient<any>(`/exceptions/${id}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exceptions'] });
    },
  });

  const getExceptionBadgeVariant = (type: string) => {
    switch (type) {
      case 'OVERTIME':
        return 'info';
      case 'MISSED_PUNCH':
        return 'danger';
      case 'LATE_IN':
      case 'EARLY_OUT':
        return 'warning';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Exceptions & Overtime Resolution
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review site attendance infractions, grace violations, and overtime wage claims.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                filter === f
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f === 'PENDING'
                ? 'Pending Review'
                : f === 'APPROVED'
                ? 'Approved'
                : f === 'REJECTED'
                ? 'Rejected'
                : 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Exception Records Card */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Exceptions</CardTitle>
          <span className="text-xs font-mono text-slate-500">
            {exceptions.length} Items Listed
          </span>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : exceptions.length === 0 ? (
            <EmptyState
              icon={<FileCheck size={28} className="text-emerald-500" />}
              title={`No ${filter !== 'ALL' ? filter.toLowerCase() : ''} exceptions`}
              description="All worker biometric punches and shift attendance records have been validated."
            />
          ) : (
            <div className="space-y-3">
              {exceptions.map((exc: any) => (
                <div
                  key={exc.id}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        exc.type === 'OVERTIME'
                          ? 'bg-purple-50 text-purple-600'
                          : exc.type === 'MISSED_PUNCH'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {exc.type === 'OVERTIME' ? (
                        <Clock size={20} />
                      ) : (
                        <AlertTriangle size={20} />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">
                          {exc.dailyAttendance?.employee?.firstName}{' '}
                          {exc.dailyAttendance?.employee?.lastName}
                        </h4>
                        <Badge variant={getExceptionBadgeVariant(exc.type)} size="sm">
                          {exc.type?.replace('_', ' ')}
                        </Badge>
                        {exc.minutes > 0 && (
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {exc.minutes} mins
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1 font-mono">
                          <Calendar size={12} className="text-slate-400" />
                          {new Date(exc.dailyAttendance?.date).toLocaleDateString()}
                        </span>
                        <span>•</span>
                        <span className="font-mono">
                          ID: {exc.dailyAttendance?.employee?.code || 'EMP-TEMP'}
                        </span>
                      </div>

                      {exc.notes && (
                        <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 italic mt-2">
                          "{exc.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions / Status */}
                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    {exc.status === 'PENDING' ? (
                      <>
                        <Button
                          variant="success"
                          size="sm"
                          leftIcon={<CheckCircle size={15} />}
                          isLoading={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              id: exc.id,
                              status: 'APPROVED',
                              notes: 'Approved via operations desk',
                            })
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          leftIcon={<XCircle size={15} />}
                          isLoading={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              id: exc.id,
                              status: 'REJECTED',
                              notes: 'Rejected via operations desk',
                            })
                          }
                        >
                          Reject
                        </Button>
                      </>
                    ) : (
                      <Badge
                        variant={exc.status === 'APPROVED' ? 'success' : 'danger'}
                        size="md"
                        dot
                      >
                        {exc.status}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
