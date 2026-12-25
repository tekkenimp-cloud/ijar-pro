import type {
  BuildingRecord,
  BuildingTreasurySummary,
  CashboxExpenseRecord,
  ReceiptVoucherRecord,
  TenantMonthLedgerRow,
  TenantRecord,
  UnitBoardItem,
  UnitRecord,
} from '../types';
import { getCurrentMonthISO, getTodayISO, shiftMonth } from './format';

export function isActiveRecord<T extends { deleted_at: string | null }>(rec: T): boolean {
  return !rec.deleted_at;
}

export function listMonthsBetween(startMonth: string, endMonth: string): string[] {
  if (!startMonth || !endMonth || startMonth > endMonth) return [];
  const months: string[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (cursor <= endMonth && guard < 240) {
    months.push(cursor);
    cursor = shiftMonth(cursor, 1);
    guard += 1;
  }
  return months;
}

export function isTenantActiveInMonth(tenant: TenantRecord, monthISO: string): boolean {
  if (tenant.deleted_at) return false;
  const startMonth = tenant.check_in_date.slice(0, 7);
  if (monthISO < startMonth) return false;
  if (tenant.status === 'ended' && tenant.check_out_date) {
    const endMonth = tenant.check_out_date.slice(0, 7);
    if (monthISO > endMonth) return false;
  }
  return true;
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toISO.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function getTenantMonthlyLedger(
  tenant: TenantRecord,
  vouchers: ReceiptVoucherRecord[],
  upToMonth = getCurrentMonthISO()
): TenantMonthLedgerRow[] {
  const startMonth = tenant.check_in_date.slice(0, 7);
  let endMonth = upToMonth;
  if (tenant.status === 'ended' && tenant.check_out_date) {
    const coMonth = tenant.check_out_date.slice(0, 7);
    if (coMonth < endMonth) endMonth = coMonth;
  }
  if (endMonth < startMonth) endMonth = startMonth;

  const tenantRentVouchers = vouchers.filter(
    (v) => !v.deleted_at && v.tenant_id === tenant.id && v.voucher_type === 'rent'
  );

  // Also include any advance-paid future months if recorded
  for (const v of tenantRentVouchers) {
    if (v.rent_month > endMonth) endMonth = v.rent_month;
  }

  const months = listMonthsBetween(startMonth, endMonth);
  return months.map((month) => {
    const mv = tenantRentVouchers
      .filter((v) => v.rent_month === month)
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
    const paid = mv.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const expected = Number(tenant.monthly_rent || 0);
    const remaining = Math.max(0, Math.round((expected - paid) * 100) / 100);
    const status: 'paid' | 'partial' | 'unpaid' =
      expected <= 0 || paid >= expected ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    return { month, expected, paid, remaining, status, vouchers: mv };
  });
}

export function getLastPaymentForTenant(
  tenantId: string,
  vouchers: ReceiptVoucherRecord[]
): ReceiptVoucherRecord | null {
  const list = vouchers
    .filter((v) => !v.deleted_at && v.tenant_id === tenantId)
    .sort((a, b) => {
      const cmp = b.payment_date.localeCompare(a.payment_date);
      if (cmp !== 0) return cmp;
      return b.created_at.localeCompare(a.created_at);
    });
  return list[0] || null;
}

export function computeUnitBoard(
  buildings: BuildingRecord[],
  units: UnitRecord[],
  tenants: TenantRecord[],
  vouchers: ReceiptVoucherRecord[],
  selectedMonth: string,
  todayISO = getTodayISO()
): UnitBoardItem[] {
  const activeBuildings = new Map(buildings.filter(isActiveRecord).map((b) => [b.id, b]));
  const activeUnits = units
    .filter(isActiveRecord)
    .sort((a, b) => a.unit_number.localeCompare(b.unit_number, 'ar', { numeric: true }));

  const activeTenants = tenants.filter(isActiveRecord);
  const activeVouchers = vouchers.filter(isActiveRecord);
  const currentMonth = todayISO.slice(0, 7);

  return activeUnits.map((unit) => {
    const building = activeBuildings.get(unit.building_id);

    // Find current active tenant on this unit (or tenant active during selectedMonth if viewing past month)
    const liveTenant = activeTenants.find((t) => t.unit_id === unit.id && t.status === 'active');
    const historicTenant =
      liveTenant ||
      activeTenants
        .filter((t) => t.unit_id === unit.id && isTenantActiveInMonth(t, selectedMonth))
        .sort((a, b) => b.check_in_date.localeCompare(a.check_in_date))[0];

    const tenant = liveTenant && isTenantActiveInMonth(liveTenant, selectedMonth)
      ? liveTenant
      : liveTenant || historicTenant;

    if (!tenant) {
      return {
        unit,
        building,
        tenant: undefined,
        status: 'vacant',
        expectedRent: unit.monthly_rent,
        paidForMonth: 0,
        remainingForMonth: 0,
        lastPaymentDate: null,
        lastPaymentAmount: null,
        lastPaymentMonth: null,
        lastVoucherNumber: null,
        totalArrears: 0,
        unpaidMonthsCount: 0,
        daysUntilCheckout: null,
      };
    }

    const monthRentVouchers = activeVouchers.filter(
      (v) => v.tenant_id === tenant.id && v.voucher_type === 'rent' && v.rent_month === selectedMonth
    );
    const paidForMonth = monthRentVouchers.reduce((s, v) => s + Number(v.amount || 0), 0);
    const expectedRent = Number(tenant.monthly_rent || unit.monthly_rent || 0);
    const remainingForMonth = Math.max(0, Math.round((expectedRent - paidForMonth) * 100) / 100);

    const status =
      expectedRent <= 0 || paidForMonth >= expectedRent
        ? 'paid'
        : paidForMonth > 0
          ? 'partial'
          : 'unpaid';

    const lastPayment = getLastPaymentForTenant(tenant.id, activeVouchers);

    // Compute cumulative arrears up to current month
    const ledger = getTenantMonthlyLedger(tenant, activeVouchers, currentMonth);
    const dueRows = ledger.filter((r) => r.month <= currentMonth && r.remaining > 0);
    const totalArrears = Math.round(dueRows.reduce((s, r) => s + r.remaining, 0) * 100) / 100;
    const unpaidMonthsCount = dueRows.length;

    const daysUntilCheckout =
      tenant.status === 'active' && tenant.check_out_date
        ? daysBetweenISO(todayISO, tenant.check_out_date)
        : null;

    return {
      unit,
      building,
      tenant,
      status,
      expectedRent,
      paidForMonth,
      remainingForMonth,
      lastPaymentDate: lastPayment?.payment_date || null,
      lastPaymentAmount: lastPayment ? Number(lastPayment.amount) : null,
      lastPaymentMonth: lastPayment?.rent_month || null,
      lastVoucherNumber: lastPayment ? Number(lastPayment.voucher_number) : null,
      totalArrears,
      unpaidMonthsCount,
      daysUntilCheckout,
    };
  });
}

export interface MonthlySummaryMetrics {
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  expectedRentTotal: number;
  collectedRentTotal: number;
  remainingRentTotal: number;
  collectionRate: number;
  cashboxInMonth: number;
  cashboxOutMonth: number;
  netCashMonth: number;
  totalCashboxBalance: number;
  totalArrearsAllTenants: number;
  expiringSoonCount: number;
}

export function computeMonthlySummary(
  board: UnitBoardItem[],
  vouchers: ReceiptVoucherRecord[],
  expenses: CashboxExpenseRecord[],
  selectedMonth: string
): MonthlySummaryMetrics {
  const activeVouchers = vouchers.filter(isActiveRecord);
  const activeExpenses = expenses.filter(isActiveRecord);

  const totalUnits = board.length;
  const occupied = board.filter((b) => b.status !== 'vacant');
  const vacantUnits = totalUnits - occupied.length;
  const paidCount = occupied.filter((b) => b.status === 'paid').length;
  const partialCount = occupied.filter((b) => b.status === 'partial').length;
  const unpaidCount = occupied.filter((b) => b.status === 'unpaid').length;

  const expectedRentTotal = occupied.reduce((s, b) => s + b.expectedRent, 0);
  const collectedRentTotal = occupied.reduce((s, b) => s + Math.min(b.paidForMonth, b.expectedRent), 0);
  const remainingRentTotal = occupied.reduce((s, b) => s + b.remainingForMonth, 0);
  const collectionRate = expectedRentTotal > 0 ? Math.round((collectedRentTotal / expectedRentTotal) * 100) : 0;

  const cashboxInMonth = activeVouchers
    .filter((v) => v.payment_date.slice(0, 7) === selectedMonth)
    .reduce((s, v) => s + Number(v.amount || 0), 0);

  const cashboxOutMonth = activeExpenses
    .filter((e) => e.expense_date.slice(0, 7) === selectedMonth)
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  const totalInAll = activeVouchers.reduce((s, v) => s + Number(v.amount || 0), 0);
  const totalOutAll = activeExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  const totalArrearsAllTenants = occupied.reduce((s, b) => s + b.totalArrears, 0);
  const expiringSoonCount = occupied.filter(
    (b) => b.daysUntilCheckout !== null && b.daysUntilCheckout >= 0 && b.daysUntilCheckout <= 30
  ).length;

  return {
    totalUnits,
    occupiedUnits: occupied.length,
    vacantUnits,
    paidCount,
    partialCount,
    unpaidCount,
    expectedRentTotal,
    collectedRentTotal,
    remainingRentTotal,
    collectionRate,
    cashboxInMonth,
    cashboxOutMonth,
    netCashMonth: cashboxInMonth - cashboxOutMonth,
    totalCashboxBalance: totalInAll - totalOutAll,
    totalArrearsAllTenants,
    expiringSoonCount,
  };
}

export function getNextVoucherNumber(vouchers: ReceiptVoucherRecord[], startAt = 1001): number {
  const maxNum = vouchers.reduce((m, v) => Math.max(m, Number(v.voucher_number || 0)), startAt - 1);
  return maxNum + 1;
}

export function getNextExpenseVoucherNumber(expenses: CashboxExpenseRecord[], startAt = 2001): number {
  const maxNum = expenses.reduce((m, e) => Math.max(m, Number(e.voucher_number || 0)), startAt - 1);
  return maxNum + 1;
}

export function resolveVoucherBuildingId(
  v: ReceiptVoucherRecord,
  unitsById: Map<string, UnitRecord>,
  tenantsById: Map<string, TenantRecord>
): string | null {
  if (v.building_id) return v.building_id;
  if (v.unit_id) {
    const u = unitsById.get(v.unit_id);
    if (u?.building_id) return u.building_id;
  }
  if (v.tenant_id) {
    const t = tenantsById.get(v.tenant_id);
    if (t) {
      const u = unitsById.get(t.unit_id);
      if (u?.building_id) return u.building_id;
    }
  }
  return null;
}

export function resolveExpenseBuildingId(
  e: CashboxExpenseRecord,
  unitsById: Map<string, UnitRecord>
): string | null {
  if (e.building_id) return e.building_id;
  if (e.unit_id) {
    const u = unitsById.get(e.unit_id);
    if (u?.building_id) return u.building_id;
  }
  return null;
}

/**
 * Computes an independent cashbox/treasury balance per building,
 * plus an optional "الصندوق العام" entry for unassigned transactions.
 * Zeroing out a building treasury records an `owner_payout` settlement voucher,
 * keeping all tenant rent statuses intact (green) and preserving full audit history.
 */
export function computeBuildingTreasuries(
  buildings: BuildingRecord[],
  units: UnitRecord[],
  tenants: TenantRecord[],
  vouchers: ReceiptVoucherRecord[],
  expenses: CashboxExpenseRecord[],
  selectedMonth: string
): BuildingTreasurySummary[] {
  const activeBuildings = buildings.filter(isActiveRecord);
  const unitsById = new Map(units.map((u) => [u.id, u]));
  const tenantsById = new Map(tenants.map((t) => [t.id, t]));
  const activeBuildingIds = new Set(activeBuildings.map((b) => b.id));

  const activeVouchers = vouchers.filter(isActiveRecord);
  const activeExpenses = expenses.filter(isActiveRecord);

  const buckets = new Map<string, BuildingTreasurySummary>();

  for (const b of activeBuildings) {
    buckets.set(b.id, {
      buildingId: b.id,
      buildingName: b.name,
      ownerName: b.owner_name || '',
      totalIn: 0,
      totalExpenses: 0,
      totalOwnerPayouts: 0,
      currentBalance: 0,
      monthIn: 0,
      monthExpenses: 0,
      monthOwnerPayouts: 0,
      receiptCount: 0,
      lastSettlementDate: null,
      lastSettlementAmount: null,
    });
  }

  const ensureGeneral = (): BuildingTreasurySummary => {
    let gen = buckets.get('__general__');
    if (!gen) {
      gen = {
        buildingId: null,
        buildingName: 'الصندوق العام (غير مرتبط بعمارة)',
        ownerName: '',
        totalIn: 0,
        totalExpenses: 0,
        totalOwnerPayouts: 0,
        currentBalance: 0,
        monthIn: 0,
        monthExpenses: 0,
        monthOwnerPayouts: 0,
        receiptCount: 0,
        lastSettlementDate: null,
        lastSettlementAmount: null,
      };
      buckets.set('__general__', gen);
    }
    return gen;
  };

  for (const v of activeVouchers) {
    const resolvedId = resolveVoucherBuildingId(v, unitsById, tenantsById);
    const target = resolvedId && activeBuildingIds.has(resolvedId) ? buckets.get(resolvedId)! : ensureGeneral();
    const amt = Number(v.amount || 0);
    target.totalIn += amt;
    target.receiptCount += 1;
    if (v.payment_date.slice(0, 7) === selectedMonth) {
      target.monthIn += amt;
    }
  }

  const sortedExpenses = [...activeExpenses].sort(
    (a, b) => b.expense_date.localeCompare(a.expense_date) || b.voucher_number - a.voucher_number
  );

  for (const e of sortedExpenses) {
    const resolvedId = resolveExpenseBuildingId(e, unitsById);
    const target = resolvedId && activeBuildingIds.has(resolvedId) ? buckets.get(resolvedId)! : ensureGeneral();
    const amt = Number(e.amount || 0);
    const isMonth = e.expense_date.slice(0, 7) === selectedMonth;
    if (e.category === 'owner_payout') {
      target.totalOwnerPayouts += amt;
      if (isMonth) target.monthOwnerPayouts += amt;
      if (!target.lastSettlementDate) {
        target.lastSettlementDate = e.expense_date;
        target.lastSettlementAmount = amt;
      }
    } else {
      target.totalExpenses += amt;
      if (isMonth) target.monthExpenses += amt;
    }
  }

  const list = Array.from(buckets.values()).map((t) => ({
    ...t,
    totalIn: Math.round(t.totalIn * 100) / 100,
    totalExpenses: Math.round(t.totalExpenses * 100) / 100,
    totalOwnerPayouts: Math.round(t.totalOwnerPayouts * 100) / 100,
    monthIn: Math.round(t.monthIn * 100) / 100,
    monthExpenses: Math.round(t.monthExpenses * 100) / 100,
    monthOwnerPayouts: Math.round(t.monthOwnerPayouts * 100) / 100,
    currentBalance: Math.round((t.totalIn - t.totalExpenses - t.totalOwnerPayouts) * 100) / 100,
  }));

  return list;
}
