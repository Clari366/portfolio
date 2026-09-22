import { apiClient } from './api-client';

export interface OfflinePunch {
  id: string;
  employeeId: string;
  employeeCode?: string;
  workerName?: string;
  tradeName?: string;
  punchType: 'IN' | 'OUT';
  punchTime: string; // ISO string
  siteId?: string;
  siteName?: string;
  latitude?: number;
  longitude?: number;
  faceImageBase64?: string;
  deviceInfo?: string;
  createdAt: number;
  status: 'PENDING' | 'SYNCING' | 'FAILED';
  error?: string;
}

const DB_NAME = 'ConstructionHRM_OfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'punchQueue';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in this environment'));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function enqueueOfflinePunch(
  punch: Omit<OfflinePunch, 'id' | 'createdAt' | 'status'>
): Promise<OfflinePunch> {
  const db = await openDB();
  const id = `punch_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const record: OfflinePunch = {
    ...punch,
    id,
    createdAt: Date.now(),
    status: 'PENDING',
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.add(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  notifyQueueChange();
  return record;
}

export async function getPendingOfflinePunches(): Promise<OfflinePunch[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const sorted = (req.result as OfflinePunch[]).sort((a, b) => b.createdAt - a.createdAt);
        resolve(sorted);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getPendingPunchCount(): Promise<number> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return 0;
  }
}

export async function removeOfflinePunch(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  notifyQueueChange();
}

export async function syncOfflinePunches(): Promise<{
  synced: number;
  failed: number;
  remaining: number;
}> {
  const punches = await getPendingOfflinePunches();
  if (punches.length === 0) {
    return { synced: 0, failed: 0, remaining: 0 };
  }

  let synced = 0;
  let failed = 0;

  for (const punch of punches) {
    try {
      await apiClient(`/attendance/punch/${punch.employeeId}`, {
        method: 'POST',
        body: JSON.stringify({
          punchType: punch.punchType,
          punchTime: punch.punchTime,
          siteId: punch.siteId,
          latitude: punch.latitude,
          longitude: punch.longitude,
          faceImageBase64: punch.faceImageBase64,
          deviceInfo: punch.deviceInfo || 'Offline Gate Kiosk (Auto-Synced)',
        }),
      });

      // On successful server write, remove from queue
      await removeOfflinePunch(punch.id);
      synced++;
    } catch (err: any) {
      failed++;
      // If server error or still offline, update status
      try {
        const db = await openDB();
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          punch.status = 'FAILED';
          punch.error = err.message || 'Sync failed';
          store.put(punch);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      } catch {
        // Ignore DB update error
      }
    }
  }

  const remaining = await getPendingPunchCount();
  notifyQueueChange();
  
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('offline-queue-synced', { detail: { synced, failed, remaining } })
    );
  }

  return { synced, failed, remaining };
}

function notifyQueueChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue-changed'));
  }
}
