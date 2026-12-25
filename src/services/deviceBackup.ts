import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { FullDataset } from '../types';

export interface DailyBackupRecord {
  date: string; // YYYY-MM-DD
  savedAt: string;
  sizeBytes: number;
  summary: string;
  nativeFilePath?: string;
  payload: BackupFileEnvelope;
}

export interface BackupFileEnvelope {
  app: 'ijar-pro';
  schema_version: number;
  exported_at: string;
  dataset: FullDataset;
}

const DB_NAME = 'ijar_pro_daily_backups_v1';
const STORE_NAME = 'snapshots';
const MAX_DAYS = 14;

function openBackupDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'date' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB backup error'));
  });
}

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export async function listDeviceBackups(): Promise<DailyBackupRecord[]> {
  try {
    const db = await openBackupDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as DailyBackupRecord[]) || [];
        rows.sort((a, b) => b.date.localeCompare(a.date));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function writeNativePhoneBackup(dateStr: string, jsonText: string): Promise<string | undefined> {
  if (!Capacitor.isNativePlatform()) return undefined;
  try {
    const filePath = `IjarPro-Backups/ijar-pro-backup-${dateStr}.json`;
    await Filesystem.writeFile({
      path: filePath,
      data: jsonText,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return `Documents/${filePath}`;
  } catch {
    // Fallback to app external data directory if Documents permission is restricted
    try {
      const filePath = `IjarPro-Backups/ijar-pro-backup-${dateStr}.json`;
      await Filesystem.writeFile({
        path: filePath,
        data: jsonText,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return `AppData/${filePath}`;
    } catch {
      return undefined;
    }
  }
}

export async function saveDailyDeviceBackup(
  dataset: FullDataset,
  force = false
): Promise<DailyBackupRecord | null> {
  try {
    const today = getTodayKey();
    const existing = await listDeviceBackups();
    if (!force && existing.some((r) => r.date === today)) {
      return existing.find((r) => r.date === today) || null;
    }

    const activeTenants = dataset.tenants.filter((t) => !t.deleted_at).length;
    const activeVouchers = dataset.receipt_vouchers.filter((v) => !v.deleted_at).length;
    const activeUnits = dataset.units.filter((u) => !u.deleted_at).length;
    const summary = `${activeUnits} وحدة • ${activeTenants} مستأجر • ${activeVouchers} سند قبض`;

    const payload: BackupFileEnvelope = {
      app: 'ijar-pro',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      dataset,
    };

    const jsonText = JSON.stringify(payload, null, 2);
    const nativeFilePath = await writeNativePhoneBackup(today, jsonText);

    const record: DailyBackupRecord = {
      date: today,
      savedAt: new Date().toISOString(),
      sizeBytes: new Blob([jsonText]).size,
      summary,
      nativeFilePath,
      payload,
    };

    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      for (const old of existing.filter((r) => r.date !== today).slice(MAX_DAYS - 1)) {
        store.delete(old.date);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return record;
  } catch {
    return null;
  }
}

export async function downloadOrShareBackupFile(
  payload: BackupFileEnvelope,
  dateStr?: string
): Promise<void> {
  const date = dateStr || getTodayKey();
  const filename = `ijar-pro-backup-${date}.json`;
  const jsonText = JSON.stringify(payload, null, 2);

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await Filesystem.writeFile({
        path: filename,
        data: jsonText,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: `نسخة احتياطية - إيجار برو (${date})`,
        text: `النسخة الاحتياطية لبيانات منظومة إيجار برو بتاريخ ${date}`,
        url: res.uri,
        dialogTitle: 'حفظ أو مشاركة النسخة الاحتياطية',
      });
      return;
    } catch {
      // Fallback to browser download below
    }
  }

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupFile(rawText: string): FullDataset {
  const parsed = JSON.parse(rawText) as Partial<BackupFileEnvelope> & {
    tables?: Record<string, unknown[]>;
  };

  if (parsed && parsed.dataset && typeof parsed.dataset === 'object') {
    const ds = parsed.dataset as Partial<FullDataset>;
    return {
      settings: ds.settings as FullDataset['settings'],
      buildings: Array.isArray(ds.buildings) ? ds.buildings : [],
      units: Array.isArray(ds.units) ? ds.units : [],
      tenants: Array.isArray(ds.tenants) ? ds.tenants : [],
      receipt_vouchers: Array.isArray(ds.receipt_vouchers) ? ds.receipt_vouchers : [],
      cashbox_expenses: Array.isArray(ds.cashbox_expenses) ? ds.cashbox_expenses : [],
    };
  }

  throw new Error('ملف النسخة الاحتياطية غير صالح أو لا يخص منظومة إيجار برو.');
}
