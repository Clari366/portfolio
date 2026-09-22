import { useState, useEffect, useCallback } from 'react';
import {
  getPendingOfflinePunches,
  getPendingPunchCount,
  syncOfflinePunches,
  type OfflinePunch,
} from './offline-queue';

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [pendingPunches, setPendingPunches] = useState<OfflinePunch[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncResult, setLastSyncResult] = useState<{
    synced: number;
    failed: number;
    timestamp: Date;
  } | null>(null);

  const refreshQueue = useCallback(async () => {
    const count = await getPendingPunchCount();
    setPendingCount(count);
    if (count > 0) {
      const items = await getPendingOfflinePunches();
      setPendingPunches(items);
    } else {
      setPendingPunches([]);
    }
  }, []);

  const triggerSync = useCallback(async () => {
    if (isSyncing || !navigator.onLine) return;
    setIsSyncing(true);
    try {
      const res = await syncOfflinePunches();
      setLastSyncResult({
        synced: res.synced,
        failed: res.failed,
        timestamp: new Date(),
      });
      await refreshQueue();
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, refreshQueue]);

  useEffect(() => {
    let mounted = true;
    const initQueue = async () => {
      if (mounted) await refreshQueue();
    };
    void initQueue();

    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleQueueChange = () => {
      refreshQueue();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('offline-queue-changed', handleQueueChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('offline-queue-changed', handleQueueChange);
    };
  }, [refreshQueue, triggerSync]);

  return {
    isOnline,
    pendingCount,
    pendingPunches,
    isSyncing,
    lastSyncResult,
    syncNow: triggerSync,
    refreshQueue,
  };
}
