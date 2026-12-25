-- Ijar Pro (إيجار برو) - Initial Cloudflare D1 Schema
-- Monthly Rental Management, Tenant Ledger & Cashbox Receipt Vouchers

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY,
  office_name TEXT NOT NULL DEFAULT 'إيجار برو',
  office_subtitle TEXT NOT NULL DEFAULT 'منظومة إدارة الإيجارات وسندات القبض',
  owner_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  logo_data_url TEXT,
  currency TEXT NOT NULL DEFAULT 'د.ل',
  receipt_footer TEXT NOT NULL DEFAULT 'يُحفظ هذا السند كإثبات رسمي لاستلام المبلغ — شكراً لتعاونكم',
  default_due_day INTEGER NOT NULL DEFAULT 1,
  whatsapp_reminder_template TEXT NOT NULL DEFAULT 'السلام عليكم أخ {name}، نذكركم بموعد سداد إيجار ({unit}) عن شهر {month} بقيمة {amount} {currency}. شاكرين حسن تعاونكم.',
  pin_enabled INTEGER NOT NULL DEFAULT 0,
  pin_hash TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  floors_count INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL,
  unit_number TEXT NOT NULL,
  unit_type TEXT NOT NULL DEFAULT 'apartment',
  floor TEXT NOT NULL DEFAULT '',
  monthly_rent REAL NOT NULL DEFAULT 0,
  electricity_meter TEXT NOT NULL DEFAULT '',
  water_meter TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_units_building ON units(building_id);

CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  alt_phone TEXT NOT NULL DEFAULT '',
  id_number TEXT NOT NULL DEFAULT '',
  occupation TEXT NOT NULL DEFAULT '',
  family_size INTEGER NOT NULL DEFAULT 1,
  check_in_date TEXT NOT NULL,
  check_out_date TEXT,
  monthly_rent REAL NOT NULL DEFAULT 0,
  due_day INTEGER NOT NULL DEFAULT 1,
  deposit_amount REAL NOT NULL DEFAULT 0,
  deposit_status TEXT NOT NULL DEFAULT 'held',
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_tenants_unit ON tenants(unit_id);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);

CREATE TABLE IF NOT EXISTS receipt_vouchers (
  id TEXT PRIMARY KEY,
  voucher_number INTEGER NOT NULL,
  tenant_id TEXT,
  unit_id TEXT,
  building_id TEXT,
  payer_name TEXT NOT NULL,
  unit_label TEXT NOT NULL DEFAULT '',
  voucher_type TEXT NOT NULL DEFAULT 'rent',
  rent_month TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_date TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  received_by TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_vouchers_tenant_month ON receipt_vouchers(tenant_id, rent_month);
CREATE INDEX IF NOT EXISTS idx_vouchers_payment_date ON receipt_vouchers(payment_date);
CREATE INDEX IF NOT EXISTS idx_vouchers_number ON receipt_vouchers(voucher_number);

CREATE TABLE IF NOT EXISTS cashbox_expenses (
  id TEXT PRIMARY KEY,
  voucher_number INTEGER NOT NULL,
  building_id TEXT,
  unit_id TEXT,
  category TEXT NOT NULL DEFAULT 'maintenance',
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  expense_date TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  paid_to TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON cashbox_expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_building ON cashbox_expenses(building_id);
