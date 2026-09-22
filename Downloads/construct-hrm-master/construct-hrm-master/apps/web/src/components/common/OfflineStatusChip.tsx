import { useState } from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { useOfflineSync } from '../../lib/useOfflineSync';

export function OfflineStatusChip() {
  const {
    isOnline,
    pendingCount,
    pendingPunches,
    isSyncing,
    lastSyncResult,
    syncNow,
  } = useOfflineSync();

  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold transition-all border shadow-2xs ${
          !isOnline
            ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
            : pendingCount > 0
            ? 'bg-amber-50 border-amber-300 text-amber-800'
            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
        }`}
        title={
          !isOnline
            ? 'Network offline - punches will be saved locally'
            : pendingCount > 0
            ? `${pendingCount} punch(es) queued locally`
            : 'Field connection active'
        }
      >
        {isSyncing ? (
          <RefreshCw size={13} className="text-amber-600 animate-spin" />
        ) : !isOnline ? (
          <WifiOff size={13} className="text-rose-600" />
        ) : (
          <Wifi size={13} className="text-emerald-600" />
        )}

        <span className="hidden sm:inline">
          {isSyncing
            ? 'Syncing...'
            : !isOnline
            ? 'Offline Mode'
            : pendingCount > 0
            ? `${pendingCount} Queued`
            : 'Online'}
        </span>

        {pendingCount > 0 && !isSyncing && (
          <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
            {pendingCount}
          </span>
        )}
      </button>

      {/* Popover Breakdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in-50 zoom-in-95">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-rose-500 animate-ping'
                }`}
              />
              <h4 className="text-xs font-bold text-slate-900">
                {isOnline ? 'Field Network Online' : 'No Internet (Field Remote)'}
              </h4>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              ✕
            </button>
          </div>

          <div className="py-3 text-xs text-slate-600 space-y-2">
            <p className="text-[11px] leading-relaxed text-slate-500">
              Biometric gate punches are cached in browser IndexedDB when 4G network drops at construction sites. Punches automatically upload once connectivity returns.
            </p>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <span className="font-medium text-slate-700">Offline Punch Queue:</span>
              <span className="font-mono font-bold text-slate-900">
                {pendingCount} records
              </span>
            </div>

            {lastSyncResult && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                <span>
                  Last sync: {lastSyncResult.synced} uploaded ({lastSyncResult.timestamp.toLocaleTimeString()})
                </span>
              </div>
            )}

            {/* List of pending items if any */}
            {pendingPunches.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pt-1">
                {pendingPunches.map((item) => (
                  <div
                    key={item.id}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        {item.workerName || item.employeeCode || 'Worker'}
                      </span>
                      <div className="text-slate-400 font-mono text-[10px] flex items-center gap-1">
                        <Clock size={10} />
                        {new Date(item.punchTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                          item.punchType === 'IN'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {item.punchType}
                      </span>
                      {item.status === 'FAILED' && (
                        <span title={item.error || 'Failed'}>
                          <AlertCircle size={12} className="text-rose-500" />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-mono">ADR-006 Offline PWA</span>
            <button
              type="button"
              disabled={isSyncing || !isOnline || pendingCount === 0}
              onClick={() => syncNow()}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
