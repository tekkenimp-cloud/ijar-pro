export type UnitType = 'apartment' | 'shop' | 'office' | 'villa' | 'warehouse';
export type DepositStatus = 'held' | 'returned' | 'deducted' | 'none';
export type TenantStatus = 'active' | 'ended';
export type VoucherType = 'rent' | 'deposit' | 'utilities' | 'other';
export type PaymentMethod = 'cash' | 'bank_transfer' | 'card' | 'check';
export type ExpenseCategory =
  | 'maintenance'
  | 'electricity'
  | 'water'
  | 'cleaning'
  | 'guard'
  | 'deposit_refund'
  | 'owner_payout'
  | 'other';

export type RentPaymentStatus = 'paid' | 'partial' | 'unpaid' | 'vacant';

export type TableName =
  | 'app_settings'
  | 'buildings'
  | 'units'
  | 'tenants'
  | 'receipt_vouchers'
  | 'cashbox_expenses';

export interface AppSettings {
  id: 'default';
  office_name: string;
  office_subtitle: string;
  owner_name: string;
  phone: string;
  address: string;
  logo_data_url: string | null;
  currency: string;
  receipt_footer: string;
  default_due_day: number;
  whatsapp_reminder_template: string;
  pin_enabled: boolean;
  pin_hash: string | null;
  updated_at: string;
}

export interface BuildingRecord {
  id: string;
  name: string;
  owner_name: string;
  address: string;
  floors_count: number;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface UnitRecord {
  id: string;
  building_id: string;
  unit_number: string;
  unit_type: UnitType;
  floor: string;
  monthly_rent: number;
  electricity_meter: string;
  water_meter: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TenantRecord {
  id: string;
  unit_id: string;
  full_name: string;
  phone: string;
  alt_phone: string;
  id_number: string;
  occupation: string;
  family_size: number;
  check_in_date: string; // YYYY-MM-DD
  check_out_date: string | null; // YYYY-MM-DD or null
  monthly_rent: number;
  due_day: number;
  deposit_amount: number;
  deposit_status: DepositStatus;
  status: TenantStatus;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ReceiptVoucherRecord {
  id: string;
  voucher_number: number;
  tenant_id: string | null;
  unit_id: string | null;
  building_id: string | null;
  payer_name: string;
  unit_label: string;
  voucher_type: VoucherType;
  rent_month: string; // YYYY-MM
  amount: number;
  payment_date: string; // YYYY-MM-DD
  payment_method: PaymentMethod;
  received_by: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CashboxExpenseRecord {
  id: string;
  voucher_number: number;
  building_id: string | null;
  unit_id: string | null;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expense_date: string; // YYYY-MM-DD
  payment_method: Exclude<PaymentMethod, 'check'>;
  paid_to: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface FullDataset {
  settings: AppSettings;
  buildings: BuildingRecord[];
  units: UnitRecord[];
  tenants: TenantRecord[];
  receipt_vouchers: ReceiptVoucherRecord[];
  cashbox_expenses: CashboxExpenseRecord[];
}

export interface UpdateInfo {
  version: string;
  releaseNotes: string;
  downloadUrl: string;
  htmlUrl: string;
  isRequired: boolean;
  publishedAt: string;
}

export type ActiveTab = 'dashboard' | 'units' | 'vouchers' | 'reports' | 'settings';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export interface TenantMonthLedgerRow {
  month: string; // YYYY-MM
  expected: number;
  paid: number;
  remaining: number;
  status: 'paid' | 'partial' | 'unpaid';
  vouchers: ReceiptVoucherRecord[];
}

export interface UnitBoardItem {
  unit: UnitRecord;
  building: BuildingRecord | undefined;
  tenant: TenantRecord | undefined;
  status: RentPaymentStatus;
  expectedRent: number;
  paidForMonth: number;
  remainingForMonth: number;
  lastPaymentDate: string | null;
  lastPaymentAmount: number | null;
  lastPaymentMonth: string | null;
  lastVoucherNumber: number | null;
  totalArrears: number;
  unpaidMonthsCount: number;
  daysUntilCheckout: number | null;
}

export interface BuildingTreasurySummary {
  buildingId: string | null;
  buildingName: string;
  ownerName: string;
  totalIn: number;
  totalExpenses: number;
  totalOwnerPayouts: number;
  currentBalance: number;
  monthIn: number;
  monthExpenses: number;
  monthOwnerPayouts: number;
  receiptCount: number;
  lastSettlementDate: string | null;
  lastSettlementAmount: number | null;
}
