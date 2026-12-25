import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { ExpenseCategory, PaymentMethod, VoucherType } from '../types';
import {
  expenseCategoryLabel,
  formatDateArabic,
  formatMoney,
  formatMonthArabic,
  getTodayISO,
  paymentMethodLabel,
  voucherTypeLabel,
} from '../utils/format';

export const VouchersPage: React.FC = () => {
  const {
    dataset,
    selectedMonth,
    summary,
    createReceiptVoucher,
    createExpenseVoucher,
    deleteExpenseVoucher,
    setActiveVoucherPreview,
  } = useApp();

  const [subTab, setSubTab] = useState<'receipts' | 'expenses'>('receipts');
  const [scope, setScope] = useState<'month' | 'all'>('all');
  const [search, setSearch] = useState('');

  // New Receipt Voucher Modal
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [rTenantId, setRTenantId] = useState('');
  const [rPayerName, setRPayerName] = useState('');
  const [rUnitLabel, setRUnitLabel] = useState('');
  const [rType, setRType] = useState<VoucherType>('rent');
  const [rMonth, setRMonth] = useState(selectedMonth);
  const [rAmount, setRAmount] = useState('');
  const [rDate, setRDate] = useState(getTodayISO());
  const [rMethod, setRMethod] = useState<PaymentMethod>('cash');
  const [rReceivedBy, setRReceivedBy] = useState(dataset.settings.owner_name || 'الإدارة');
  const [rNotes, setRNotes] = useState('');

  // New Expense Modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [eBuildingId, setEBuildingId] = useState('');
  const [eCategory, setECategory] = useState<ExpenseCategory>('maintenance');
  const [eDesc, setEDesc] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eDate, setEDate] = useState(getTodayISO());
  const [eMethod, setEMethod] = useState<Exclude<PaymentMethod, 'check'>>('cash');
  const [ePaidTo, setEPaidTo] = useState('');
  const [eNotes, setENotes] = useState('');

  const [deleteExpId, setDeleteExpId] = useState<string | null>(null);

  const cur = dataset.settings.currency;
  const activeTenants = useMemo(
    () => dataset.tenants.filter((t) => !t.deleted_at && t.status === 'active'),
    [dataset.tenants]
  );
  const activeBuildings = useMemo(() => dataset.buildings.filter((b) => !b.deleted_at), [dataset.buildings]);

  const receipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.receipt_vouchers
      .filter((v) => !v.deleted_at)
      .filter((v) => (scope === 'month' ? v.payment_date.slice(0, 7) === selectedMonth : true))
      .filter((v) => {
        if (!q) return true;
        return [String(v.voucher_number), v.payer_name, v.unit_label, v.notes].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.voucher_number - a.voucher_number);
  }, [dataset.receipt_vouchers, scope, selectedMonth, search]);

  const expenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.cashbox_expenses
      .filter((e) => !e.deleted_at)
      .filter((e) => (scope === 'month' ? e.expense_date.slice(0, 7) === selectedMonth : true))
      .filter((e) => {
        if (!q) return true;
        return [String(e.voucher_number), e.description, e.paid_to, e.notes].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.voucher_number - a.voucher_number);
  }, [dataset.cashbox_expenses, scope, selectedMonth, search]);

  const handleSelectTenant = (tenantId: string) => {
    setRTenantId(tenantId);
    const t = activeTenants.find((x) => x.id === tenantId);
    if (!t) return;
    const u = dataset.units.find((x) => x.id === t.unit_id);
    const b = u ? dataset.buildings.find((x) => x.id === u.building_id) : undefined;
    setRPayerName(t.full_name);
    setRUnitLabel(b && u ? `${b.name} - ${u.unit_number}` : u?.unit_number || '');
    setRAmount(String(t.monthly_rent));
  };

  const openReceiptForm = () => {
    setRTenantId('');
    setRPayerName('');
    setRUnitLabel('');
    setRType('rent');
    setRMonth(selectedMonth);
    setRAmount('');
    setRDate(getTodayISO());
    setRMethod('cash');
    setRReceivedBy(dataset.settings.owner_name || 'الإدارة');
    setRNotes('');
    setReceiptOpen(true);
  };

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(rAmount);
    if (!rPayerName.trim() || !Number.isFinite(num) || num <= 0) return;

    const tenant = activeTenants.find((t) => t.id === rTenantId);
    const unit = tenant ? dataset.units.find((u) => u.id === tenant.unit_id) : undefined;

    const created = await createReceiptVoucher({
      tenant_id: tenant?.id || null,
      unit_id: unit?.id || null,
      building_id: unit?.building_id || null,
      payer_name: rPayerName,
      unit_label: rUnitLabel,
      voucher_type: rType,
      rent_month: rMonth,
      amount: num,
      payment_date: rDate,
      payment_method: rMethod,
      received_by: rReceivedBy,
      notes: rNotes,
    });
    setReceiptOpen(false);
    setActiveVoucherPreview(created);
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(eAmount);
    if (!eDesc.trim() || !Number.isFinite(num) || num <= 0) return;
    await createExpenseVoucher({
      building_id: eBuildingId || null,
      unit_id: null,
      category: eCategory,
      description: eDesc,
      amount: num,
      expense_date: eDate,
      payment_method: eMethod,
      paid_to: ePaidTo,
      notes: eNotes,
    });
    setExpenseOpen(false);
    setEDesc('');
    setEAmount('');
    setEPaidTo('');
    setENotes('');
  };

  return (
    <div className="space-y-3.5">
      {/* Cashbox Treasury Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-surface-900 to-slate-800 text-white p-4 border border-slate-800 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 font-bold">صافي رصيد الصندوق الكلي</p>
              <p className="text-xl font-black text-emerald-400">{formatMoney(summary.totalCashboxBalance, cur)}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white/10 text-[11px] font-bold">
            {formatMonthArabic(selectedMonth)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-2.5">
            <div className="flex items-center gap-1 text-emerald-300 text-[11px] font-bold">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>مقبوضات الشهر</span>
            </div>
            <p className="text-base font-black text-white mt-0.5">{formatMoney(summary.cashboxInMonth, cur)}</p>
          </div>
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-2.5">
            <div className="flex items-center gap-1 text-rose-300 text-[11px] font-bold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>مصروفات الشهر</span>
            </div>
            <p className="text-base font-black text-white mt-0.5">{formatMoney(summary.cashboxOutMonth, cur)}</p>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('receipts')}
          className={`py-2.5 rounded-xl text-xs font-black transition-all ${
            subTab === 'receipts' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          سندات القبض ({receipts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`py-2.5 rounded-xl text-xs font-black transition-all ${
            subTab === 'expenses' ? 'bg-rose-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          سندات الصرف ({expenses.length})
        </button>
      </div>

      {/* Search + Scope + New Button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم السند، الاسم، أو الوحدة..."
            className="w-full rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 pr-9 pl-3 py-2.5 text-xs font-semibold"
          />
        </div>
        <button
          type="button"
          onClick={() => setScope(scope === 'all' ? 'month' : 'all')}
          className="px-3 py-2.5 rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 text-xs font-bold shrink-0"
        >
          {scope === 'all' ? 'كل الفترات' : 'الشهر الحالي'}
        </button>
        <button
          type="button"
          onClick={() => (subTab === 'receipts' ? openReceiptForm() : setExpenseOpen(true))}
          className={`px-3.5 py-2.5 rounded-2xl text-white text-xs font-black flex items-center gap-1 shrink-0 ${
            subTab === 'receipts' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{subTab === 'receipts' ? 'سند قبض' : 'سند صرف'}</span>
        </button>
      </div>

      {/* Lists */}
      {subTab === 'receipts' ? (
        receipts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-400">
            لا توجد سندات قبض مسجلة بعد
          </div>
        ) : (
          <div className="space-y-2.5">
            {receipts.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveVoucherPreview(v)}
                className="w-full text-right rounded-3xl bg-white dark:bg-surface-900 hover:bg-slate-50 dark:hover:bg-surface-800/80 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3 shadow-sm transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex flex-col items-center justify-center shrink-0">
                    <ReceiptText className="w-4 h-4" />
                    <span className="text-[9px] font-black leading-none mt-0.5">#{v.voucher_number}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">{v.payer_name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {v.unit_label || voucherTypeLabel(v.voucher_type)} • عن {formatMonthArabic(v.rent_month)}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {formatDateArabic(v.payment_date)} • {paymentMethodLabel(v.payment_method)}
                    </p>
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    +{formatMoney(v.amount, cur)}
                  </p>
                  <span className="text-[10px] font-bold text-slate-400">عرض السند</span>
                </div>
              </button>
            ))}
          </div>
        )
      ) : expenses.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-400">
          لا توجد سندات صرف أو مصروفات مسجلة
        </div>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((e) => {
            const b = e.building_id ? activeBuildings.find((x) => x.id === e.building_id) : undefined;
            return (
              <div
                key={e.id}
                className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-black">
                      #{e.voucher_number} • {expenseCategoryLabel(e.category)}
                    </span>
                    {b && <span className="text-[11px] text-slate-500 truncate">{b.name}</span>}
                  </div>
                  <p className="text-sm font-black text-slate-900 dark:text-white mt-1 truncate">{e.description}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatDateArabic(e.expense_date)} {e.paid_to ? `• المستفيد: ${e.paid_to}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <p className="text-sm font-black text-rose-600 dark:text-rose-400">-{formatMoney(e.amount, cur)}</p>
                  <button
                    type="button"
                    onClick={() => setDeleteExpId(e.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                    aria-label="حذف سند الصرف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Receipt Voucher Modal */}
      {receiptOpen && (
        <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateReceipt}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-emerald-600 dark:text-emerald-400">إصدار سند قبض صندوق جديد</h3>
              <button
                type="button"
                onClick={() => setReceiptOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-surface-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeTenants.length > 0 && (
              <div>
                <label className="block text-xs font-bold mb-1">اختر مستأجراً (أو اكتب الاسم يدوياً بالأسفل)</label>
                <select
                  value={rTenantId}
                  onChange={(e) => handleSelectTenant(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  <option value="">— سند قبض عام / يدوي —</option>
                  {activeTenants.map((t) => {
                    const u = dataset.units.find((x) => x.id === t.unit_id);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.full_name} ({u?.unit_number || 'وحدة'} - {formatMoney(t.monthly_rent, cur)})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">استلمنا من السيد *</label>
                <input
                  type="text"
                  required
                  value={rPayerName}
                  onChange={(e) => setRPayerName(e.target.value)}
                  placeholder="اسم المستأجر أو الدافع"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">الوحدة / البيان</label>
                <input
                  type="text"
                  value={rUnitLabel}
                  onChange={(e) => setRUnitLabel(e.target.value)}
                  placeholder="شقة / محل..."
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">المبلغ ({cur}) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="0.01"
                  step="0.01"
                  value={rAmount}
                  onChange={(e) => setRAmount(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-base font-black text-emerald-600 dark:text-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">نوع القبض</label>
                <select
                  value={rType}
                  onChange={(e) => setRType(e.target.value as VoucherType)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  <option value="rent">إيجار شهري</option>
                  <option value="deposit">تأمين / ضمان</option>
                  <option value="utilities">كهرباء / مياه / خدمات</option>
                  <option value="other">إيراد آخر</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">عن شهر</label>
                <input
                  type="month"
                  required
                  value={rMonth}
                  onChange={(e) => setRMonth(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">تاريخ الدفعة</label>
                <input
                  type="date"
                  required
                  value={rDate}
                  onChange={(e) => setRDate(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">طريقة الدفع</label>
                <select
                  value={rMethod}
                  onChange={(e) => setRMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  <option value="cash">نقداً (الصندوق)</option>
                  <option value="bank_transfer">تحويل مصرفي</option>
                  <option value="card">بطاقة مصرفية</option>
                  <option value="check">صك مصرفي</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">المستلم</label>
                <input
                  type="text"
                  value={rReceivedBy}
                  onChange={(e) => setRReceivedBy(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">ملاحظات</label>
              <input
                type="text"
                value={rNotes}
                onChange={(e) => setRNotes(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>

            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm">
              إصدار وعرض سند القبض
            </button>
          </form>
        </div>
      )}

      {/* New Expense Modal */}
      {expenseOpen && (
        <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateExpense}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-rose-500">تسجيل سند صرف / مصروف عمارة</h3>
              <button
                type="button"
                onClick={() => setExpenseOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-surface-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">التصنيف</label>
                <select
                  value={eCategory}
                  onChange={(e) => setECategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-bold"
                >
                  <option value="maintenance">صيانة وإصلاحات</option>
                  <option value="electricity">كهرباء العمارة</option>
                  <option value="water">مياه وصرف</option>
                  <option value="cleaning">نظافة</option>
                  <option value="guard">حراسة وإدارة</option>
                  <option value="deposit_refund">رد تأمين لمستأجر</option>
                  <option value="other">مصروف آخر</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">العمارة (اختياري)</label>
                <select
                  value={eBuildingId}
                  onChange={(e) => setEBuildingId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-bold"
                >
                  <option value="">مصروف عام</option>
                  {activeBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">البيان / وصف المصروف *</label>
              <input
                type="text"
                required
                value={eDesc}
                onChange={(e) => setEDesc(e.target.value)}
                placeholder="مثال: صيانة مصعد أو سباكة شقة 102"
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">المبلغ ({cur}) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="0.01"
                  step="0.01"
                  value={eAmount}
                  onChange={(e) => setEAmount(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-base font-black text-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">التاريخ</label>
                <input
                  type="date"
                  required
                  value={eDate}
                  onChange={(e) => setEDate(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">المستفيد / الفني</label>
                <input
                  type="text"
                  value={ePaidTo}
                  onChange={(e) => setEPaidTo(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">طريقة الصرف</label>
                <select
                  value={eMethod}
                  onChange={(e) => setEMethod(e.target.value as Exclude<PaymentMethod, 'check'>)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold"
                >
                  <option value="cash">نقداً (الصندوق)</option>
                  <option value="bank_transfer">تحويل مصرفي</option>
                  <option value="card">بطاقة مصرفية</option>
                </select>
              </div>
            </div>

            <button type="submit" className="w-full py-3 rounded-2xl bg-rose-600 text-white font-black text-sm">
              حفظ سند الصرف
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteExpId)}
        title="حذف سند الصرف"
        message="هل أنت متأكد من حذف سند الصرف هذا؟ سيتم تحديث صافي رصيد الصندوق تلقائياً."
        confirmLabel="نعم، حذف"
        onConfirm={async () => {
          if (deleteExpId) await deleteExpenseVoucher(deleteExpId);
          setDeleteExpId(null);
        }}
        onCancel={() => setDeleteExpId(null)}
      />
    </div>
  );
};
