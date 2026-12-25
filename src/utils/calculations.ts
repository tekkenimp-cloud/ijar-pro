import type {
  BuildingRecord,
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
