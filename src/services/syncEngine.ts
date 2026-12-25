import {
  ALL_SYNC_TABLES,
  getPendingQueue,
  getRecord,
  loadFullDataset,
  putRecord,
  removeQueueItems,
  setMeta,
} from '../db/localDb';
import type { TableName } from '../types';
import { resolveApiBase } from './apiConfig';
import { saveDailyDeviceBackup } from './deviceBackup';

const NUMERIC_FIELDS_BY_TABLE: Partial<Record<TableName, string[]>> = {
  app_settings: ['default_due_day'],
  buildings: ['floors_count'],
  units: ['monthly_rent'],
  tenants: ['family_size', 'monthly_rent', 'due_day', 'deposit_amount'],
  receipt_vouchers: ['voucher_number', 'amount'],
  cashbox_expenses: ['voucher_number', 'amount'],
};

function normalizeRemoteRow(table: TableName, raw: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = { ...raw };
  const numericFields = NUMERIC_FIELDS_BY_TABLE[table] || [];
  for (const field of numericFields) {
    if (row[field] !== null && row[field] !== undefined) {
      row[field] = Number(row[field]);
    }
  }
  return row;
}

let isSyncing = false;

export interface SyncResult {
  status: 'synced' | 'offline' | 'error';
  pushed: number;
  pulled: number;
  errorMessage?: string;
}

export async function runAutoDailyBackup(force = false): Promise<void> {
  try {
    const dataset = await loadFullDataset();
    await saveDailyDeviceBackup(dataset, force);
  } catch {
    // Non-fatal
  }
}

export async function runFullSync(): Promise<SyncResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    void runAutoDailyBackup(false);
    return { status: 'offline', pushed: 0, pulled: 0 };
  }
  if (isSyncing) {
    return { status: 'synced', pushed: 0, pulled: 0 };
  }

  isSyncing = true;
  let pushed = 0;
  let pulled = 0;

  try {
    const apiBase = resolveApiBase();

    // 1. Push pending local mutations in 1 batched request
    const queue = await getPendingQueue();
    const pendingKeySet = new Set(queue.map((q) => q.key));
    const batches: Array<{ table: string; rows: Record<string, unknown>[] }> = [];
    const keysToClear: string[] = [];

    for (const table of ALL_SYNC_TABLES) {
      const tableItems = queue.filter((q) => q.table === table);
      if (tableItems.length === 0) continue;
      const rows: Record<string, unknown>[] = [];
      for (const item of tableItems) {
        const rec = await getRecord(table, item.id);
        if (rec) rows.push(rec as unknown as Record<string, unknown>);
        keysToClear.push(item.key);
      }
      if (rows.length > 0) {
        batches.push({ table, rows });
        pushed += rows.length;
      }
    }

    if (batches.length > 0) {
      const pushResp = await fetch(`${apiBase}/api/sync/push-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batches }),
      });
      if (!pushResp.ok) {
        throw new Error(`فشل رفع التعديلات إلى السحابة (${pushResp.status})`);
      }
    }

    if (keysToClear.length > 0) {
      await removeQueueItems(keysToClear);
      for (const k of keysToClear) pendingKeySet.delete(k);
    }

    // 2. Pull all tables in 1 request and merge Last-Write-Wins (LWW)
    const pullResp = await fetch(`${apiBase}/api/sync/pull-all`, { cache: 'no-store' });
    if (!pullResp.ok) {
      throw new Error(`فشل سحب البيانات من السحابة (${pullResp.status})`);
    }
    const pullData = (await pullResp.json()) as { tables?: Record<string, Record<string, unknown>[]> };
    const remoteTables = pullData.tables || {};

    for (const table of ALL_SYNC_TABLES) {
      const data = remoteTables[table];
      if (!Array.isArray(data)) continue;
      for (const rawRow of data) {
        const remote = normalizeRemoteRow(table, rawRow);
        const id = String(remote.id);
        const queueKey = `${table}:${id}`;
        const local = await getRecord(table, id);
        if (pendingKeySet.has(queueKey) && local) continue;

        const remoteUpdated = String(remote.updated_at || '');
        const localUpdated = local ? String((local as { updated_at?: string }).updated_at || '') : '';
        if (!local || remoteUpdated > localUpdated) {
          await putRecord(table, remote as never, false);
          pulled += 1;
        }
      }
    }

    await setMeta('last_synced_at', new Date().toISOString());
    void runAutoDailyBackup(false);
    return { status: 'synced', pushed, pulled };
  } catch (err) {
    void runAutoDailyBackup(false);
    const msg = err instanceof Error ? err.message : 'تعذر الاتصال بالسحابة';
    return { status: 'error', pushed, pulled, errorMessage: msg };
  } finally {
    isSyncing = false;
  }
}

export async function clearRemoteBusinessData(): Promise<{ ok: boolean; error?: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: true };
  }
  try {
    const apiBase = resolveApiBase();
    const resp = await fetch(`${apiBase}/api/sync/clear-business`, { method: 'POST' });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ أثناء مسح البيانات السحابية' };
  }
}

export function subscribeToPeriodicSync(onRemoteChange: () => void): () => void {
  const timer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      void runFullSync().then((res) => {
        if (res.pulled > 0) onRemoteChange();
      });
    }
  }, 45_000);

  return () => window.clearInterval(timer);
}
