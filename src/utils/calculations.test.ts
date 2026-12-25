import { describe, expect, it } from 'vitest';
import { compareSemver } from '../services/updater';
import type { BuildingRecord, CashboxExpenseRecord, ReceiptVoucherRecord, TenantRecord, UnitRecord } from '../types';
import {
  computeBuildingTreasuries,
  computeMonthlySummary,
  computeUnitBoard,
  getNextVoucherNumber,
  getTenantMonthlyLedger,
} from './calculations';
import { amountToArabicWords, normalizeWhatsAppPhone } from './format';

const NOW = '2026-12-25T10:00:00.000Z';

const buildings: BuildingRecord[] = [
  { id: 'b1', name: 'عمارة النخيل', owner_name: 'الحاج عبدالله', address: 'طرابلس', floors_count: 3, notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
  { id: 'b2', name: 'محلات السراج', owner_name: 'شركة المنار', address: 'طرابلس', floors_count: 1, notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
];

const units: UnitRecord[] = [
  { id: 'u1', building_id: 'b1', unit_number: 'شقة 1', unit_type: 'apartment', floor: '1', monthly_rent: 1500, electricity_meter: '', water_meter: '', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
  { id: 'u2', building_id: 'b1', unit_number: 'شقة 2', unit_type: 'apartment', floor: '1', monthly_rent: 1200, electricity_meter: '', water_meter: '', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
  { id: 'u3', building_id: 'b1', unit_number: 'شقة 3', unit_type: 'apartment', floor: '2', monthly_rent: 1000, electricity_meter: '', water_meter: '', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
  { id: 'u4', building_id: 'b1', unit_number: 'شقة 4', unit_type: 'apartment', floor: '2', monthly_rent: 1000, electricity_meter: '', water_meter: '', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null },
];

const tenants: TenantRecord[] = [
  {
    id: 't1', unit_id: 'u1', full_name: 'محمد سالم', phone: '0912345678', alt_phone: '', id_number: '',
    occupation: '', family_size: 4, check_in_date: '2026-10-01', check_out_date: '2027-01-10',
    monthly_rent: 1500, due_day: 1, deposit_amount: 1500, deposit_status: 'held', status: 'active',
    notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 't2', unit_id: 'u2', full_name: 'أحمد فرج', phone: '0925566778', alt_phone: '', id_number: '',
    occupation: '', family_size: 3, check_in_date: '2026-11-01', check_out_date: null,
    monthly_rent: 1200, due_day: 5, deposit_amount: 1200, deposit_status: 'held', status: 'active',
    notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 't3', unit_id: 'u3', full_name: 'خالد رمضان', phone: '0918877665', alt_phone: '', id_number: '',
    occupation: '', family_size: 2, check_in_date: '2026-11-01', check_out_date: null,
    monthly_rent: 1000, due_day: 1, deposit_amount: 0, deposit_status: 'none', status: 'active',
    notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
];

const vouchers: ReceiptVoucherRecord[] = [
  {
    id: 'v1', voucher_number: 1001, tenant_id: 't1', unit_id: 'u1', building_id: 'b1',
    payer_name: 'محمد سالم', unit_label: 'عمارة النخيل - شقة 1', voucher_type: 'rent',
    rent_month: '2026-10', amount: 1500, payment_date: '2026-10-02', payment_method: 'cash',
    received_by: 'الإدارة', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 'v2', voucher_number: 1002, tenant_id: 't1', unit_id: 'u1', building_id: 'b1',
    payer_name: 'محمد سالم', unit_label: 'عمارة النخيل - شقة 1', voucher_type: 'rent',
    rent_month: '2026-11', amount: 1500, payment_date: '2026-11-02', payment_method: 'cash',
    received_by: 'الإدارة', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 'v3', voucher_number: 1003, tenant_id: 't1', unit_id: 'u1', building_id: 'b1',
    payer_name: 'محمد سالم', unit_label: 'عمارة النخيل - شقة 1', voucher_type: 'rent',
    rent_month: '2026-12', amount: 1500, payment_date: '2026-12-03', payment_method: 'cash',
    received_by: 'الإدارة', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 'v4', voucher_number: 1004, tenant_id: 't2', unit_id: 'u2', building_id: 'b1',
    payer_name: 'أحمد فرج', unit_label: 'عمارة النخيل - شقة 2', voucher_type: 'rent',
    rent_month: '2026-11', amount: 1200, payment_date: '2026-11-05', payment_method: 'bank_transfer',
    received_by: 'الإدارة', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
  {
    id: 'v5', voucher_number: 1005, tenant_id: 't2', unit_id: 'u2', building_id: 'b1',
    payer_name: 'أحمد فرج', unit_label: 'عمارة النخيل - شقة 2', voucher_type: 'rent',
    rent_month: '2026-12', amount: 600, payment_date: '2026-12-08', payment_method: 'cash',
    received_by: 'الإدارة', notes: 'دفعة جزئية', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
];

const expenses: CashboxExpenseRecord[] = [
  {
    id: 'e1', voucher_number: 2001, building_id: 'b1', unit_id: null, category: 'maintenance',
    description: 'صيانة مصعد', amount: 300, expense_date: '2026-12-10', payment_method: 'cash',
    paid_to: 'فني', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
  },
];

describe('Ijar Pro Rental & Cashbox Calculations', () => {
  it('computes green (paid), partial, red (unpaid), vacant, last payment date, and arrears accurately', () => {
    const board = computeUnitBoard(buildings, units, tenants, vouchers, '2026-12', '2026-12-25');
    const u1 = board.find((b) => b.unit.id === 'u1')!;
    const u2 = board.find((b) => b.unit.id === 'u2')!;
    const u3 = board.find((b) => b.unit.id === 'u3')!;
    const u4 = board.find((b) => b.unit.id === 'u4')!;

    expect(u1.status).toBe('paid');
    expect(u1.remainingForMonth).toBe(0);
    expect(u1.lastPaymentDate).toBe('2026-12-03');
    expect(u1.totalArrears).toBe(0);
    expect(u1.daysUntilCheckout).toBe(16); // 2026-12-25 -> 2027-01-10

    expect(u2.status).toBe('partial');
    expect(u2.paidForMonth).toBe(600);
    expect(u2.remainingForMonth).toBe(600);
    expect(u2.lastPaymentDate).toBe('2026-12-08');
    expect(u2.totalArrears).toBe(600);

    expect(u3.status).toBe('unpaid');
    expect(u3.lastPaymentDate).toBeNull();
    expect(u3.totalArrears).toBe(2000); // Nov + Dec unpaid
    expect(u3.unpaidMonthsCount).toBe(2);

    expect(u4.status).toBe('vacant');
  });

  it('computes monthly summary and cashbox balances accurately', () => {
    const board = computeUnitBoard(buildings, units, tenants, vouchers, '2026-12', '2026-12-25');
    const summary = computeMonthlySummary(board, vouchers, expenses, '2026-12');

    expect(summary.totalUnits).toBe(4);
    expect(summary.paidCount).toBe(1);
    expect(summary.partialCount).toBe(1);
    expect(summary.unpaidCount).toBe(1);
    expect(summary.vacantUnits).toBe(1);
    expect(summary.expectedRentTotal).toBe(3700);
    expect(summary.collectedRentTotal).toBe(2100);
    expect(summary.remainingRentTotal).toBe(1600);
    expect(summary.cashboxInMonth).toBe(2100);
    expect(summary.cashboxOutMonth).toBe(300);
    expect(summary.netCashMonth).toBe(1800);
    expect(summary.totalCashboxBalance).toBe(6000); // 6300 in - 300 out
    expect(summary.expiringSoonCount).toBe(1);
  });

  it('generates monthly tenant ledger rows and next sequential voucher number', () => {
    const ledger = getTenantMonthlyLedger(tenants[2], vouchers, '2026-12');
    expect(ledger).toHaveLength(2);
    expect(ledger[0].status).toBe('unpaid');
    expect(ledger[1].status).toBe('unpaid');
    expect(getNextVoucherNumber(vouchers)).toBe(1006);
  });

  it('converts amounts to Arabic Tafqeet words properly', () => {
    expect(amountToArabicWords(1500, 'د.ل')).toBe('ألف وخمسمائة دينار ليبي فقط لا غير');
    expect(amountToArabicWords(2250, 'د.ل')).toBe('ألفان ومائتان وخمسون دينار ليبي فقط لا غير');
  });

  it('normalizes Libyan phone numbers for WhatsApp and compares semver versions', () => {
    expect(normalizeWhatsAppPhone('0912345678')).toBe('218912345678');
    expect(normalizeWhatsAppPhone('+218 92-556-6778')).toBe('218925566778');
    expect(compareSemver('1.1.0', '1.0.0')).toBe(1);
    expect(compareSemver('v1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.2.0')).toBe(-1);
  });

  it('computes independent treasuries per building and zeroes out a building treasury without affecting tenants or other buildings', () => {
    const b2Voucher: ReceiptVoucherRecord = {
      id: 'v-b2', voucher_number: 1006, tenant_id: null, unit_id: null, building_id: 'b2',
      payer_name: 'محل 1', unit_label: 'محلات السراج - محل 1', voucher_type: 'rent',
      rent_month: '2026-12', amount: 2500, payment_date: '2026-12-04', payment_method: 'cash',
      received_by: 'الإدارة', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
    };

    const before = computeBuildingTreasuries(buildings, units, tenants, [...vouchers, b2Voucher], expenses, '2026-12');
    const trB1 = before.find((t) => t.buildingId === 'b1')!;
    const trB2 = before.find((t) => t.buildingId === 'b2')!;

    expect(trB1.totalIn).toBe(6300);
    expect(trB1.totalExpenses).toBe(300);
    expect(trB1.currentBalance).toBe(6000);
    expect(trB2.currentBalance).toBe(2500);

    // Zero out Building 1 by handing over its full 6000 balance to the building owners
    const settlement: CashboxExpenseRecord = {
      id: 'e-settle-b1', voucher_number: 2002, building_id: 'b1', unit_id: null, category: 'owner_payout',
      description: 'تصفير خزينة عمارة النخيل', amount: 6000, expense_date: '2026-12-25',
      payment_method: 'cash', paid_to: 'الحاج عبدالله', notes: '', created_at: NOW, updated_at: NOW, deleted_at: null,
    };

    const after = computeBuildingTreasuries(
      buildings,
      units,
      tenants,
      [...vouchers, b2Voucher],
      [...expenses, settlement],
      '2026-12'
    );
    const trB1After = after.find((t) => t.buildingId === 'b1')!;
    const trB2After = after.find((t) => t.buildingId === 'b2')!;

    expect(trB1After.currentBalance).toBe(0);
    expect(trB1After.totalOwnerPayouts).toBe(6000);
    expect(trB1After.lastSettlementDate).toBe('2026-12-25');
    expect(trB2After.currentBalance).toBe(2500); // Building 2 completely untouched!

    // Tenant 1 in Building 1 stays GREEN (paid) even after treasury reset!
    const boardAfter = computeUnitBoard(buildings, units, tenants, [...vouchers, b2Voucher], '2026-12', '2026-12-25');
    expect(boardAfter.find((b) => b.unit.id === 'u1')!.status).toBe('paid');
  });
});
