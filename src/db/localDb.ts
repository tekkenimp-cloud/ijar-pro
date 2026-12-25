import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DEFAULT_CURRENCY,
  DEFAULT_OFFICE_NAME,
  DEFAULT_OFFICE_SUBTITLE,
  DEFAULT_RECEIPT_FOOTER,
  DEFAULT_WHATSAPP_TEMPLATE,
} from '../config/version';
import type {
  AppSettings,
  BuildingRecord,
  CashboxExpenseRecord,
  FullDataset,
  ReceiptVoucherRecord,
  TableName,
  TenantRecord,
  UnitRecord,
} from '../types';

export interface SyncQueueItem {
  key: string; // `${table}:${id}`
  table: TableName;
  id: string;
  queued_at: string;
}

interface IjarProDB extends DBSchema {
  app_settings: { key: string; value: AppSettings };
  buildings: { key: string; value: BuildingRecord };
  units: { key: string; value: UnitRecord };
  tenants: { key: string; value: TenantRecord };
  receipt_vouchers: { key: string; value: ReceiptVoucherRecord };
  cashbox_expenses: { key: string; value: CashboxExpenseRecord };
  sync_queue: { key: string; value: SyncQueueItem };
  meta: { key: string; value: { key: string; value: string } };
}

const DB_NAME = 'ijar_pro_db';
const DB_VERSION = 1;

export const DATA_TABLES: Exclude<TableName, 'app_settings'>[] = [
  'buildings',
  'units',
  'tenants',
  'receipt_vouchers',
  'cashbox_expenses',
];

export const ALL_SYNC_TABLES: TableName[] = ['app_settings', ...DATA_TABLES];

let dbPromise: Promise<IDBPDatabase<IjarProDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<IjarProDB>> {
  if (!dbPromise) {
    dbPromise = openDB<IjarProDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const stores: TableName[] = [
          'app_settings',
          'buildings',
          'units',
          'tenants',
          'receipt_vouchers',
          'cashbox_expenses',
        ];
        for (const s of stores) {
          if (!db.objectStoreNames.contains(s)) {
            db.createObjectStore(s, { keyPath: 'id' });
          }
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function createDefaultSettings(): AppSettings {
  return {
    id: 'default',
    office_name: DEFAULT_OFFICE_NAME,
    office_subtitle: DEFAULT_OFFICE_SUBTITLE,
    owner_name: '',
    phone: '',
    address: '',
    logo_data_url: null,
    currency: DEFAULT_CURRENCY,
    receipt_footer: DEFAULT_RECEIPT_FOOTER,
    default_due_day: 1,
    whatsapp_reminder_template: DEFAULT_WHATSAPP_TEMPLATE,
    pin_enabled: false,
    pin_hash: null,
    updated_at: new Date(0).toISOString(),
  };
}

export async function loadFullDataset(): Promise<FullDataset> {
  const db = await getDb();
  const [settingsRow, buildings, units, tenants, receipt_vouchers, cashbox_expenses] = await Promise.all([
    db.get('app_settings', 'default'),
    db.getAll('buildings'),
    db.getAll('units'),
    db.getAll('tenants'),
    db.getAll('receipt_vouchers'),
    db.getAll('cashbox_expenses'),
  ]);

  let settings = settingsRow;
  if (!settings) {
    settings = createDefaultSettings();
    await db.put('app_settings', settings);
  }

  return {
    settings,
    buildings,
    units,
    tenants,
    receipt_vouchers,
    cashbox_expenses,
  };
}

export async function putRecord<T extends TableName>(
  table: T,
  record: IjarProDB[T]['value'],
  enqueueForSync = true
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([table, 'sync_queue'], 'readwrite');
  await tx.objectStore(table).put(record as never);
  if (enqueueForSync) {
    const id = (record as { id: string }).id;
    await tx.objectStore('sync_queue').put({
      key: `${table}:${id}`,
      table,
      id,
      queued_at: new Date().toISOString(),
    });
  }
  await tx.done;
}

export async function getRecord<T extends TableName>(
  table: T,
  id: string
): Promise<IjarProDB[T]['value'] | undefined> {
  const db = await getDb();
  return db.get(table, id);
}

export async function getPendingQueue(): Promise<SyncQueueItem[]> {
  const db = await getDb();
  return db.getAll('sync_queue');
}

export async function removeQueueItems(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('sync_queue', 'readwrite');
  for (const key of keys) {
    await tx.store.delete(key);
  }
  await tx.done;
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.get('meta', key);
  return row ? row.value : null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key, value });
}

export async function clearBusinessDataLocal(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([...DATA_TABLES, 'sync_queue'], 'readwrite');
  for (const tbl of DATA_TABLES) {
    await tx.objectStore(tbl).clear();
  }
  await tx.objectStore('sync_queue').clear();
  await tx.done;
}

export async function replaceFullDatasetLocal(
  dataset: FullDataset,
  enqueueAllForSync = true
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([...ALL_SYNC_TABLES, 'sync_queue'], 'readwrite');
  const now = new Date().toISOString();

  if (dataset.settings) {
    await tx.objectStore('app_settings').put({ ...createDefaultSettings(), ...dataset.settings, id: 'default' });
    if (enqueueAllForSync) {
      await tx.objectStore('sync_queue').put({
        key: 'app_settings:default',
        table: 'app_settings',
        id: 'default',
        queued_at: now,
      });
    }
  }

  const map: Record<Exclude<TableName, 'app_settings'>, Array<{ id: string }>> = {
    buildings: dataset.buildings || [],
    units: dataset.units || [],
    tenants: dataset.tenants || [],
    receipt_vouchers: dataset.receipt_vouchers || [],
    cashbox_expenses: dataset.cashbox_expenses || [],
  };

  for (const tbl of DATA_TABLES) {
    const store = tx.objectStore(tbl);
    await store.clear();
    for (const row of map[tbl]) {
      await store.put(row as never);
      if (enqueueAllForSync) {
        await tx.objectStore('sync_queue').put({
          key: `${tbl}:${row.id}`,
          table: tbl,
          id: row.id,
          queued_at: now,
        });
      }
    }
  }

  await tx.done;
}
