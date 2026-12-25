import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearBusinessDataLocal,
  createDefaultSettings,
  getMeta,
  getPendingQueue,
  loadFullDataset,
  putRecord,
  replaceFullDatasetLocal,
} from '../db/localDb';
import { buildDemoRentalData } from '../services/demoData';
import { listDeviceBackups, saveDailyDeviceBackup, type DailyBackupRecord } from '../services/deviceBackup';
import { initPwaAutoUpdater } from '../services/pwaUpdater';
import {
  clearRemoteBusinessData,
  runAutoDailyBackup,
  runFullSync,
  subscribeToPeriodicSync,
} from '../services/syncEngine';
import { checkForGitHubUpdate } from '../services/updater';
import type {
  ActiveTab,
  AppSettings,
  BuildingRecord,
  BuildingTreasurySummary,
  CashboxExpenseRecord,
  FullDataset,
  ReceiptVoucherRecord,
  TenantRecord,
  ToastMessage,
  UnitBoardItem,
  UnitRecord,
  UpdateInfo,
} from '../types';
import {
  computeBuildingTreasuries,
  computeMonthlySummary,
  computeUnitBoard,
  getNextExpenseVoucherNumber,
  getNextVoucherNumber,
  type MonthlySummaryMetrics,
} from '../utils/calculations';
import { getCurrentMonthISO } from '../utils/format';

export type SyncBadgeState = 'synced' | 'syncing' | 'offline' | 'error';

interface AppContextValue {
  loading: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;

  dataset: FullDataset;
  board: UnitBoardItem[];
  summary: MonthlySummaryMetrics;
  buildingTreasuries: BuildingTreasurySummary[];

  isUnlocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;

  syncState: SyncBadgeState;
  lastSyncedAt: string | null;
  pendingCount: number;
  syncError: string | null;
  triggerSync: (silent?: boolean) => Promise<void>;

  deviceBackups: DailyBackupRecord[];
  refreshDeviceBackups: () => Promise<void>;
  createManualDeviceBackup: () => Promise<void>;
  restoreDataset: (ds: FullDataset) => Promise<void>;

  updateModalInfo: UpdateInfo | null;
  dismissUpdateModal: () => void;
  checkAppUpdates: (manual?: boolean) => Promise<void>;
  pwaUpdateReady: boolean;
  applyPwaUpdate: () => void;

  toasts: ToastMessage[];
  showToast: (text: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;

  // CRUD Mutations
  saveSettings: (patch: Partial<AppSettings>) => Promise<void>;
  saveBuilding: (input: Partial<BuildingRecord> & { name: string }) => Promise<BuildingRecord>;
  deleteBuilding: (id: string) => Promise<void>;
  saveUnit: (input: Partial<UnitRecord> & { building_id: string; unit_number: string }) => Promise<UnitRecord>;
  deleteUnit: (id: string) => Promise<void>;
  saveTenant: (
    input: Partial<TenantRecord> & { unit_id: string; full_name: string; check_in_date: string; monthly_rent: number }
  ) => Promise<TenantRecord>;
  endTenantContract: (
    tenantId: string,
    checkOutDate: string,
    depositStatus: TenantRecord['deposit_status'],
    notes?: string
  ) => Promise<void>;
  deleteTenant: (id: string) => Promise<void>;
  createReceiptVoucher: (
    input: Omit<ReceiptVoucherRecord, 'id' | 'voucher_number' | 'created_at' | 'updated_at' | 'deleted_at'> & {
      id?: string;
      voucher_number?: number;
    }
  ) => Promise<ReceiptVoucherRecord>;
  deleteReceiptVoucher: (id: string) => Promise<void>;
  createExpenseVoucher: (
    input: Omit<CashboxExpenseRecord, 'id' | 'voucher_number' | 'created_at' | 'updated_at' | 'deleted_at'> & {
      id?: string;
      voucher_number?: number;
    }
  ) => Promise<CashboxExpenseRecord>;
  deleteExpenseVoucher: (id: string) => Promise<void>;

  seedDemoData: () => Promise<void>;
  resetAllBusinessData: () => Promise<void>;

  // Global Quick Modals
  activeVoucherPreview: ReceiptVoucherRecord | null;
  setActiveVoucherPreview: (v: ReceiptVoucherRecord | null) => void;
  activeSettlementPreview: CashboxExpenseRecord | null;
  setActiveSettlementPreview: (e: CashboxExpenseRecord | null) => void;
  quickCollectItem: UnitBoardItem | null;
  setQuickCollectItem: (item: UnitBoardItem | null) => void;
  activeTenantDrawerId: string | null;
  setActiveTenantDrawerId: (id: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = 'ijar_pro_theme';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());

  const [dataset, setDataset] = useState<FullDataset>({
    settings: createDefaultSettings(),
    buildings: [],
    units: [],
    tenants: [],
    receipt_vouchers: [],
    cashbox_expenses: [],
  });

  const [isUnlocked, setIsUnlocked] = useState(true);
  const [syncState, setSyncState] = useState<SyncBadgeState>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [deviceBackups, setDeviceBackups] = useState<DailyBackupRecord[]>([]);

  const [updateModalInfo, setUpdateModalInfo] = useState<UpdateInfo | null>(null);
  const [pwaUpdateReady, setPwaUpdateReady] = useState(false);
  const pwaApplyRef = useRef<(() => void) | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeVoucherPreview, setActiveVoucherPreview] = useState<ReceiptVoucherRecord | null>(null);
  const [activeSettlementPreview, setActiveSettlementPreview] = useState<CashboxExpenseRecord | null>(null);
  const [quickCollectItem, setQuickCollectItem] = useState<UnitBoardItem | null>(null);
  const [activeTenantDrawerId, setActiveTenantDrawerId] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (darkMode) html.classList.add('dark');
    else html.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  const reloadLocal = useCallback(async () => {
    const [ds, queue, synced] = await Promise.all([
      loadFullDataset(),
      getPendingQueue(),
      getMeta('last_synced_at'),
    ]);
    setDataset(ds);
    setPendingCount(queue.length);
    setLastSyncedAt(synced);
    return ds;
  }, []);

  const refreshDeviceBackups = useCallback(async () => {
    const list = await listDeviceBackups();
    setDeviceBackups(list);
  }, []);

  const triggerSync = useCallback(
    async (silent = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncState('offline');
        if (!silent) showToast('أنت غير متصل بالإنترنت — البيانات محفوظة محلياً بأمان', 'info');
        return;
      }
      setSyncState('syncing');
      const res = await runFullSync();
      await reloadLocal();
      await refreshDeviceBackups();
      if (res.status === 'synced') {
        setSyncState('synced');
        setSyncError(null);
        if (!silent) {
          showToast(
            res.pushed > 0 || res.pulled > 0
              ? `تمت المزامنة (رفع ${res.pushed} • سحب ${res.pulled})`
              : 'البيانات متزامنة بالكامل مع السحابة',
            'success'
          );
        }
      } else if (res.status === 'offline') {
        setSyncState('offline');
      } else {
        setSyncState('error');
        setSyncError(res.errorMessage || 'تعذر الاتصال بالسحابة');
        if (!silent) showToast(res.errorMessage || 'تعذر المزامنة الآن — محفوظة محلياً', 'warning');
      }
    },
    [reloadLocal, refreshDeviceBackups, showToast]
  );

  const scheduleDebouncedSync = useCallback(() => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void triggerSync(true);
    }, 1400);
  }, [triggerSync]);

  const checkAppUpdates = useCallback(
    async (manual = false) => {
      const result = await checkForGitHubUpdate();
      if (result.hasUpdate && result.update) {
        setUpdateModalInfo(result.update);
        return;
      }
      if (manual) {
        if (result.status === 'offline') {
          showToast('لا يوجد اتصال بالإنترنت لفحص التحديثات', 'warning');
        } else if (result.status === 'up_to_date') {
          showToast('تطبيقك على أحدث إصدار متاح', 'success');
        } else {
          showToast('لا توجد تحديثات جديدة حالياً', 'info');
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const ds = await reloadLocal();
      if (!active) return;
      if (ds.settings.pin_enabled && ds.settings.pin_hash) {
        setIsUnlocked(false);
      }
      await runAutoDailyBackup(false);
      await refreshDeviceBackups();
      setLoading(false);

      // Background initial sync + updater checks
      void triggerSync(true);
      void checkAppUpdates(false);
      void initPwaAutoUpdater((applyFn) => {
        pwaApplyRef.current = applyFn;
        setPwaUpdateReady(true);
      });
    })();

    const onOnline = () => {
      void triggerSync(true);
    };
    const onOffline = () => {
      setSyncState('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const unsubPeriodic = subscribeToPeriodicSync(() => {
      void reloadLocal();
    });

    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubPeriodic();
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [reloadLocal, refreshDeviceBackups, triggerSync, checkAppUpdates]);

  const board = useMemo(
    () =>
      computeUnitBoard(
        dataset.buildings,
        dataset.units,
        dataset.tenants,
        dataset.receipt_vouchers,
        selectedMonth
      ),
    [dataset.buildings, dataset.units, dataset.tenants, dataset.receipt_vouchers, selectedMonth]
  );

  const summary = useMemo(
    () => computeMonthlySummary(board, dataset.receipt_vouchers, dataset.cashbox_expenses, selectedMonth),
    [board, dataset.receipt_vouchers, dataset.cashbox_expenses, selectedMonth]
  );

  const buildingTreasuries = useMemo(
    () =>
      computeBuildingTreasuries(
        dataset.buildings,
        dataset.units,
        dataset.tenants,
        dataset.receipt_vouchers,
        dataset.cashbox_expenses,
        selectedMonth
      ),
    [
      dataset.buildings,
      dataset.units,
      dataset.tenants,
      dataset.receipt_vouchers,
      dataset.cashbox_expenses,
      selectedMonth,
    ]
  );

  // Mutations
  const saveSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const updated: AppSettings = {
        ...dataset.settings,
        ...patch,
        id: 'default',
        updated_at: new Date().toISOString(),
      };
      await putRecord('app_settings', updated, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم حفظ الإعدادات بنجاح');
    },
    [dataset.settings, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const saveBuilding = useCallback(
    async (input: Partial<BuildingRecord> & { name: string }): Promise<BuildingRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? dataset.buildings.find((b) => b.id === input.id) : undefined;
      const rec: BuildingRecord = {
        id: existing?.id || input.id || crypto.randomUUID(),
        name: input.name.trim(),
        owner_name: (input.owner_name ?? existing?.owner_name ?? '').trim(),
        address: (input.address ?? existing?.address ?? '').trim(),
        floors_count: Number(input.floors_count ?? existing?.floors_count ?? 1),
        notes: (input.notes ?? existing?.notes ?? '').trim(),
        created_at: existing?.created_at || now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('buildings', rec, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(existing ? 'تم تحديث بيانات العمارة' : 'تمت إضافة العمارة بنجاح');
      return rec;
    },
    [dataset.buildings, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const deleteBuilding = useCallback(
    async (id: string) => {
      const existing = dataset.buildings.find((b) => b.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('buildings', { ...existing, deleted_at: now, updated_at: now }, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم حذف العمارة', 'info');
    },
    [dataset.buildings, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const saveUnit = useCallback(
    async (input: Partial<UnitRecord> & { building_id: string; unit_number: string }): Promise<UnitRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? dataset.units.find((u) => u.id === input.id) : undefined;
      const rec: UnitRecord = {
        id: existing?.id || input.id || crypto.randomUUID(),
        building_id: input.building_id,
        unit_number: input.unit_number.trim(),
        unit_type: input.unit_type ?? existing?.unit_type ?? 'apartment',
        floor: (input.floor ?? existing?.floor ?? '').trim(),
        monthly_rent: Number(input.monthly_rent ?? existing?.monthly_rent ?? 0),
        electricity_meter: (input.electricity_meter ?? existing?.electricity_meter ?? '').trim(),
        water_meter: (input.water_meter ?? existing?.water_meter ?? '').trim(),
        notes: (input.notes ?? existing?.notes ?? '').trim(),
        created_at: existing?.created_at || now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('units', rec, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(existing ? 'تم تحديث بيانات الوحدة' : 'تمت إضافة الوحدة بنجاح');
      return rec;
    },
    [dataset.units, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const deleteUnit = useCallback(
    async (id: string) => {
      const existing = dataset.units.find((u) => u.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('units', { ...existing, deleted_at: now, updated_at: now }, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم حذف الوحدة', 'info');
    },
    [dataset.units, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const saveTenant = useCallback(
    async (
      input: Partial<TenantRecord> & {
        unit_id: string;
        full_name: string;
        check_in_date: string;
        monthly_rent: number;
      }
    ): Promise<TenantRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? dataset.tenants.find((t) => t.id === input.id) : undefined;
      const rec: TenantRecord = {
        id: existing?.id || input.id || crypto.randomUUID(),
        unit_id: input.unit_id,
        full_name: input.full_name.trim(),
        phone: (input.phone ?? existing?.phone ?? '').trim(),
        alt_phone: (input.alt_phone ?? existing?.alt_phone ?? '').trim(),
        id_number: (input.id_number ?? existing?.id_number ?? '').trim(),
        occupation: (input.occupation ?? existing?.occupation ?? '').trim(),
        family_size: Number(input.family_size ?? existing?.family_size ?? 1),
        check_in_date: input.check_in_date,
        check_out_date: input.check_out_date !== undefined ? input.check_out_date || null : existing?.check_out_date ?? null,
        monthly_rent: Number(input.monthly_rent),
        due_day: Number(input.due_day ?? existing?.due_day ?? dataset.settings.default_due_day ?? 1),
        deposit_amount: Number(input.deposit_amount ?? existing?.deposit_amount ?? 0),
        deposit_status: input.deposit_status ?? existing?.deposit_status ?? 'held',
        status: input.status ?? existing?.status ?? 'active',
        notes: (input.notes ?? existing?.notes ?? '').trim(),
        created_at: existing?.created_at || now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('tenants', rec, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(existing ? 'تم تحديث بيانات المستأجر' : 'تم تسجيل المستأجر والعقد بنجاح');
      return rec;
    },
    [dataset.tenants, dataset.settings.default_due_day, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const endTenantContract = useCallback(
    async (
      tenantId: string,
      checkOutDate: string,
      depositStatus: TenantRecord['deposit_status'],
      notes?: string
    ) => {
      const existing = dataset.tenants.find((t) => t.id === tenantId);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord(
        'tenants',
        {
          ...existing,
          status: 'ended',
          check_out_date: checkOutDate,
          deposit_status: depositStatus,
          notes: notes !== undefined ? notes : existing.notes,
          updated_at: now,
        },
        true
      );
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم تسجيل خروج المستأجر وإخلاء الوحدة بنجاح');
    },
    [dataset.tenants, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const deleteTenant = useCallback(
    async (id: string) => {
      const existing = dataset.tenants.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('tenants', { ...existing, deleted_at: now, updated_at: now }, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم حذف سجل المستأجر', 'info');
    },
    [dataset.tenants, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const createReceiptVoucher = useCallback(
    async (
      input: Omit<ReceiptVoucherRecord, 'id' | 'voucher_number' | 'created_at' | 'updated_at' | 'deleted_at'> & {
        id?: string;
        voucher_number?: number;
      }
    ): Promise<ReceiptVoucherRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? dataset.receipt_vouchers.find((v) => v.id === input.id) : undefined;
      const voucher_number =
        existing?.voucher_number ?? input.voucher_number ?? getNextVoucherNumber(dataset.receipt_vouchers, 1001);

      const rec: ReceiptVoucherRecord = {
        id: existing?.id || input.id || crypto.randomUUID(),
        voucher_number,
        tenant_id: input.tenant_id || null,
        unit_id: input.unit_id || null,
        building_id: input.building_id || null,
        payer_name: input.payer_name.trim(),
        unit_label: input.unit_label.trim(),
        voucher_type: input.voucher_type,
        rent_month: input.rent_month,
        amount: Number(input.amount),
        payment_date: input.payment_date,
        payment_method: input.payment_method,
        received_by: (input.received_by || dataset.settings.owner_name || 'الإدارة').trim(),
        notes: (input.notes || '').trim(),
        created_at: existing?.created_at || now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('receipt_vouchers', rec, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(`تم إصدار سند قبض رقم #${rec.voucher_number} بنجاح`);
      return rec;
    },
    [dataset.receipt_vouchers, dataset.settings.owner_name, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const deleteReceiptVoucher = useCallback(
    async (id: string) => {
      const existing = dataset.receipt_vouchers.find((v) => v.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('receipt_vouchers', { ...existing, deleted_at: now, updated_at: now }, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(`تم إلغاء سند القبض #${existing.voucher_number}`, 'info');
    },
    [dataset.receipt_vouchers, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const createExpenseVoucher = useCallback(
    async (
      input: Omit<CashboxExpenseRecord, 'id' | 'voucher_number' | 'created_at' | 'updated_at' | 'deleted_at'> & {
        id?: string;
        voucher_number?: number;
      }
    ): Promise<CashboxExpenseRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? dataset.cashbox_expenses.find((e) => e.id === input.id) : undefined;
      const voucher_number =
        existing?.voucher_number ?? input.voucher_number ?? getNextExpenseVoucherNumber(dataset.cashbox_expenses, 2001);

      const rec: CashboxExpenseRecord = {
        id: existing?.id || input.id || crypto.randomUUID(),
        voucher_number,
        building_id: input.building_id || null,
        unit_id: input.unit_id || null,
        category: input.category,
        description: input.description.trim(),
        amount: Number(input.amount),
        expense_date: input.expense_date,
        payment_method: input.payment_method,
        paid_to: (input.paid_to || '').trim(),
        notes: (input.notes || '').trim(),
        created_at: existing?.created_at || now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('cashbox_expenses', rec, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast(
        rec.category === 'owner_payout'
          ? `تم تصفير/تسليم خزينة العمارة وإصدار سند #${rec.voucher_number}`
          : `تم تسجيل سند صرف رقم #${rec.voucher_number}`
      );
      return rec;
    },
    [dataset.cashbox_expenses, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const deleteExpenseVoucher = useCallback(
    async (id: string) => {
      const existing = dataset.cashbox_expenses.find((e) => e.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('cashbox_expenses', { ...existing, deleted_at: now, updated_at: now }, true);
      await reloadLocal();
      scheduleDebouncedSync();
      showToast('تم حذف سند الصرف', 'info');
    },
    [dataset.cashbox_expenses, reloadLocal, scheduleDebouncedSync, showToast]
  );

  const createManualDeviceBackup = useCallback(async () => {
    const ds = await loadFullDataset();
    const rec = await saveDailyDeviceBackup(ds, true);
    await refreshDeviceBackups();
    if (rec) {
      showToast(
        rec.nativeFilePath
          ? `تم حفظ النسخة الاحتياطية على الهاتف (${rec.nativeFilePath})`
          : 'تم حفظ النسخة الاحتياطية اليومية على الجهاز بنجاح'
      );
    } else {
      showToast('تعذر حفظ النسخة الاحتياطية', 'error');
    }
  }, [refreshDeviceBackups, showToast]);

  const restoreDataset = useCallback(
    async (ds: FullDataset) => {
      await replaceFullDatasetLocal(ds, true);
      await reloadLocal();
      await runAutoDailyBackup(true);
      await refreshDeviceBackups();
      scheduleDebouncedSync();
      showToast('تمت استعادة النسخة الاحتياطية وجاري مزامنتها مع السحابة');
    },
    [reloadLocal, refreshDeviceBackups, scheduleDebouncedSync, showToast]
  );

  const seedDemoData = useCallback(async () => {
    const demo = buildDemoRentalData();
    await replaceFullDatasetLocal(
      {
        settings: dataset.settings,
        ...demo,
      },
      true
    );
    await reloadLocal();
    await runAutoDailyBackup(true);
    await refreshDeviceBackups();
    scheduleDebouncedSync();
    showToast('تمت تعبئة بيانات تجريبية جاهزة للمعاينة');
  }, [dataset.settings, reloadLocal, refreshDeviceBackups, scheduleDebouncedSync, showToast]);

  const resetAllBusinessData = useCallback(async () => {
    await clearBusinessDataLocal();
    await clearRemoteBusinessData();
    await reloadLocal();
    await runAutoDailyBackup(true);
    await refreshDeviceBackups();
    showToast('تم مسح جميع البيانات للبدء من الصفر', 'info');
  }, [reloadLocal, refreshDeviceBackups, showToast]);

  const value: AppContextValue = {
    loading,
    darkMode,
    toggleDarkMode,
    activeTab,
    setActiveTab,
    selectedMonth,
    setSelectedMonth,
    dataset,
    board,
    summary,
    buildingTreasuries,
    isUnlocked,
    unlockApp: () => setIsUnlocked(true),
    lockApp: () => setIsUnlocked(false),
    syncState,
    lastSyncedAt,
    pendingCount,
    syncError,
    triggerSync,
    deviceBackups,
    refreshDeviceBackups,
    createManualDeviceBackup,
    restoreDataset,
    updateModalInfo,
    dismissUpdateModal: () => setUpdateModalInfo(null),
    checkAppUpdates,
    pwaUpdateReady,
    applyPwaUpdate: () => pwaApplyRef.current?.(),
    toasts,
    showToast,
    removeToast,
    saveSettings,
    saveBuilding,
    deleteBuilding,
    saveUnit,
    deleteUnit,
    saveTenant,
    endTenantContract,
    deleteTenant,
    createReceiptVoucher,
    deleteReceiptVoucher,
    createExpenseVoucher,
    deleteExpenseVoucher,
    seedDemoData,
    resetAllBusinessData,
    activeVoucherPreview,
    setActiveVoucherPreview,
    activeSettlementPreview,
    setActiveSettlementPreview,
    quickCollectItem,
    setQuickCollectItem,
    activeTenantDrawerId,
    setActiveTenantDrawerId,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
