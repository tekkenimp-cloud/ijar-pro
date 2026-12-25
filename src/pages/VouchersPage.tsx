import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  HandCoins,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { BuildingTreasurySummary, ExpenseCategory, PaymentMethod, VoucherType } from '../types';
import { resolveExpenseBuildingId, resolveVoucherBuildingId } from '../utils/calculations';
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
    buildingTreasuries,
    createReceiptVoucher,
    createExpenseVoucher,
    deleteExpenseVoucher,
    setActiveVoucherPreview,
    setActiveSettlementPreview,
  } = useApp();

  const [subTab, setSubTab] = useState<'receipts' | 'settlements' | 'expenses'>('receipts');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('all'); // 'all' | buildingId | '__general__'
  const [scope, setScope] = useState<'month' | 'all'>('all');
  const [search, setSearch] = useState('');

  // Zero-out / Settlement Modal for a specific building treasury
  const [settleTarget, setSettleTarget] = useState<BuildingTreasurySummary | null>(null);
  const [sAmount, setSAmount] = useState('');
  const [sOwnerName, setSOwnerName] = useState('');
  const [sDate, setSDate] = useState(getTodayISO());
  const [sMethod, setSMethod] = useState<Exclude<PaymentMethod, 'check'>>('cash');
  const [sDesc, setSDesc] = useState('');
  const [sNotes, setSNotes] = useState('');

  // New Receipt Voucher Modal
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [rTenantId, setRTenantId] = useState('');
  const [rBuildingId, setRBuildingId] = useState('');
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
  const [eCategory, setECategory] = useState<Exclude<ExpenseCategory, 'owner_payout'>>('maintenance');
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
  const unitsById = useMemo(() => new Map(dataset.units.map((u) => [u.id, u])), [dataset.units]);
  const tenantsById = useMemo(() => new Map(dataset.tenants.map((t) => [t.id, t])), [dataset.tenants]);

  const matchesBuilding = (bId: string | null) => {
    if (selectedBuildingId === 'all') return true;
    if (selectedBuildingId === '__general__') return bId === null;
    return bId === selectedBuildingId;
  };

  const receipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.receipt_vouchers
      .filter((v) => !v.deleted_at)
      .filter((v) => matchesBuilding(resolveVoucherBuildingId(v, unitsById, tenantsById)))
      .filter((v) => (scope === 'month' ? v.payment_date.slice(0, 7) === selectedMonth : true))
      .filter((v) => {
        if (!q) return true;
        return [String(v.voucher_number), v.payer_name, v.unit_label, v.notes].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.voucher_number - a.voucher_number);
  }, [dataset.receipt_vouchers, selectedBuildingId, scope, selectedMonth, search, unitsById, tenantsById]);

  const settlements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.cashbox_expenses
      .filter((e) => !e.deleted_at && e.category === 'owner_payout')
      .filter((e) => matchesBuilding(resolveExpenseBuildingId(e, unitsById)))
      .filter((e) => (scope === 'month' ? e.expense_date.slice(0, 7) === selectedMonth : true))
      .filter((e) => {
        if (!q) return true;
        return [String(e.voucher_number), e.description, e.paid_to, e.notes].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.voucher_number - a.voucher_number);
  }, [dataset.cashbox_expenses, selectedBuildingId, scope, selectedMonth, search, unitsById]);

  const expenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.cashbox_expenses
      .filter((e) => !e.deleted_at && e.category !== 'owner_payout')
      .filter((e) => matchesBuilding(resolveExpenseBuildingId(e, unitsById)))
      .filter((e) => (scope === 'month' ? e.expense_date.slice(0, 7) === selectedMonth : true))
      .filter((e) => {
        if (!q) return true;
        return [String(e.voucher_number), e.description, e.paid_to, e.notes].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.voucher_number - a.voucher_number);
  }, [dataset.cashbox_expenses, selectedBuildingId, scope, selectedMonth, search, unitsById]);

  const openZeroOutModal = (treasury: BuildingTreasurySummary) => {
    setSettleTarget(treasury);
    setSAmount(treasury.currentBalance > 0 ? String(treasury.currentBalance) : '');
    setSOwnerName(treasury.ownerName || '');
    setSDate(getTodayISO());
    setSMethod('cash');
    setSDesc(`تصفير خزينة ${treasury.buildingName} وتسليم العوائد لأصحاب العمارة`);
    setSNotes('');
  };

  const handleConfirmZeroOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const num = Number.parseFloat(sAmount);
    if (!Number.isFinite(num) || num <= 0) return;

    const created = await createExpenseVoucher({
      building_id: settleTarget.buildingId,
      unit_id: null,
      category: 'owner_payout',
      description: sDesc.trim() || `تصفير خزينة ${settleTarget.buildingName}`,
      amount: num,
      expense_date: sDate,
      payment_method: sMethod,
      paid_to: sOwnerName.trim() || settleTarget.ownerName || 'أصحاب العمارة',
      notes: sNotes,
    });
    setSettleTarget(null);
    setActiveSettlementPreview(created);
  };

  const handleSelectTenant = (tenantId: string) => {
    setRTenantId(tenantId);
    const t = activeTenants.find((x) => x.id === tenantId);
    if (!t) return;
    const u = dataset.units.find((x) => x.id === t.unit_id);
    const b = u ? dataset.buildings.find((x) => x.id === u.building_id) : undefined;
    setRBuildingId(b?.id || u?.building_id || '');
    setRPayerName(t.full_name);
    setRUnitLabel(b && u ? `${b.name} - ${u.unit_number}` : u?.unit_number || '');
    setRAmount(String(t.monthly_rent));
  };

  const openReceiptForm = () => {
    setRTenantId('');
    setRBuildingId(selectedBuildingId !== 'all' && selectedBuildingId !== '__general__' ? selectedBuildingId : '');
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

  const openExpenseForm = () => {
    setEBuildingId(selectedBuildingId !== 'all' && selectedBuildingId !== '__general__' ? selectedBuildingId : '');
    setECategory('maintenance');
    setEDesc('');
    setEAmount('');
    setEDate(getTodayISO());
    setEMethod('cash');
    setEPaidTo('');
    setENotes('');
    setExpenseOpen(true);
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
      building_id: unit?.building_id || rBuildingId || null,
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
  };

  const selectedTreasuryLabel = useMemo(() => {
    if (selectedBuildingId === 'all') return 'جميع الخزائن';
    const found = buildingTreasuries.find(
      (t) => (t.buildingId || '__general__') === selectedBuildingId
    );
    return found?.buildingName || 'خزينة محددة';
  }, [selectedBuildingId, buildingTreasuries]);

  return (
    <div className="space-y-4">
      {/* Grand Treasury Overview Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-surface-900 to-slate-800 text-white p-4 border border-slate-800 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 font-bold">إجمالي الرصيد المتاح في جميع الخزائن</p>
              <p className="text-xl font-black text-emerald-400">{formatMoney(summary.totalCashboxBalance, cur)}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white/10 text-[11px] font-bold">
            {buildingTreasuries.length} {buildingTreasuries.length === 1 ? 'خزينة' : 'خزائن'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-2.5">
            <div className="flex items-center gap-1 text-emerald-300 text-[11px] font-bold">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>مقبوضات {formatMonthArabic(selectedMonth)}</span>
            </div>
            <p className="text-base font-black text-white mt-0.5">{formatMoney(summary.cashboxInMonth, cur)}</p>
          </div>
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-2.5">
            <div className="flex items-center gap-1 text-rose-300 text-[11px] font-bold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>صرف وتسليمات الشهر</span>
            </div>
            <p className="text-base font-black text-white mt-0.5">{formatMoney(summary.cashboxOutMonth, cur)}</p>
          </div>
        </div>
      </div>

      {/* Dedicated Per-Building Treasuries Section */}
      {buildingTreasuries.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-500" />
              <span>خزينة كل عمارة على حدة</span>
            </h2>
            {selectedBuildingId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedBuildingId('all')}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 underline"
              >
                عرض جميع الخزائن
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {buildingTreasuries.map((tr) => {
              const key = tr.buildingId || '__general__';
              const isSelected = selectedBuildingId === key;
              const isZero = tr.currentBalance <= 0;

              return (
                <div
                  key={key}
                  className={`rounded-3xl border p-4 transition-all shadow-sm ${
                    isSelected
                      ? 'bg-emerald-500/5 border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        خزينة {tr.buildingName}
                      </h3>
                      {tr.ownerName && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          أصحاب العمارة: <strong className="text-slate-700 dark:text-slate-200">{tr.ownerName}</strong>
                        </p>
                      )}
                    </div>

                    <div className="text-left shrink-0">
                      {isZero ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 dark:bg-surface-800 text-slate-600 dark:text-slate-300 text-xs font-black">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>مصفّرة (0 {cur})</span>
                        </span>
                      ) : (
                        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-center">
                          <span className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            الرصيد بالخزينة
                          </span>
                          <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                            {formatMoney(tr.currentBalance, cur)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Breakdown Strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-surface-800/70 border border-slate-200/70 dark:border-slate-700/50 p-2.5 text-[11px] mb-3">
                    <div>
                      <span className="text-slate-500 block">إجمالي الإيجارات</span>
                      <strong className="text-emerald-600 dark:text-emerald-400 font-black">
                        {formatMoney(tr.totalIn, cur)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">المصروفات</span>
                      <strong className="text-rose-500 font-black">{formatMoney(tr.totalExpenses, cur)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">تم تسليمه للمالك</span>
                      <strong className="text-amber-600 dark:text-amber-400 font-black">
                        {formatMoney(tr.totalOwnerPayouts, cur)}
                      </strong>
                    </div>
                  </div>

                  {tr.lastSettlementDate && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                      آخر تصفير/تسليم: <strong>{formatDateArabic(tr.lastSettlementDate)}</strong> (
                      {formatMoney(tr.lastSettlementAmount || 0, cur)})
                    </p>
                  )}

                  {/* Per-Building Treasury Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={tr.currentBalance <= 0}
                      onClick={() => openZeroOutModal(tr)}
                      className="flex-1 py-2.5 px-3 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:hover:bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-all"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>تصفير الخزينة (تسليم للمالك)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedBuildingId(isSelected ? 'all' : key)}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isSelected ? 'إلغاء الفلتر' : `الحركات (${tr.receiptCount})`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Building Filter Banner */}
      {selectedBuildingId !== 'all' && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 flex items-center justify-between text-xs">
          <span className="font-black text-emerald-700 dark:text-emerald-300">
            عرض حركات: {selectedTreasuryLabel}
          </span>
          <button
            type="button"
            onClick={() => setSelectedBuildingId('all')}
            className="font-bold text-slate-600 dark:text-slate-300 underline"
          >
            الكل
          </button>
        </div>
      )}

      {/* 3 Sub-Tabs: Receipts | Settlements (Zero-Outs) | Maintenance Expenses */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('receipts')}
          className={`py-2 rounded-xl text-[11px] font-black transition-all ${
            subTab === 'receipts' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          القبض ({receipts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settlements')}
          className={`py-2 rounded-xl text-[11px] font-black transition-all ${
            subTab === 'settlements' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          تصفير الخزائن ({settlements.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`py-2 rounded-xl text-[11px] font-black transition-all ${
            subTab === 'expenses' ? 'bg-rose-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          المصروفات ({expenses.length})
        </button>
      </div>

      {/* Search + Scope + New Action */}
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
          {scope === 'all' ? 'الكل' : 'الشهر'}
        </button>
        <button
          type="button"
          onClick={() => (subTab === 'expenses' ? openExpenseForm() : openReceiptForm())}
          className={`px-3 py-2.5 rounded-2xl text-white text-xs font-black flex items-center gap-1 shrink-0 ${
            subTab === 'expenses' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{subTab === 'expenses' ? 'مصروف' : 'سند قبض'}</span>
        </button>
      </div>

      {/* Lists */}
      {subTab === 'receipts' ? (
        receipts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-400">
            لا توجد سندات قبض في هذا النطاق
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
      ) : subTab === 'settlements' ? (
        settlements.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-1">
            <HandCoins className="w-8 h-8 mx-auto text-amber-500 mb-1" />
            <p className="text-xs font-black text-slate-600 dark:text-slate-300">لا توجد عمليات تصفير خزينة مسجلة بعد</p>
            <p className="text-[11px] text-slate-400">
              اضغط على «تصفير الخزينة (تسليم للمالك)» من بطاقة أي عمارة بالأعلى عند تسليم الفلوس لأصحاب العمارة
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {settlements.map((e) => {
              const b = e.building_id ? activeBuildings.find((x) => x.id === e.building_id) : undefined;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setActiveSettlementPreview(e)}
                  className="w-full text-right rounded-3xl bg-white dark:bg-surface-900 hover:bg-amber-500/5 border border-amber-500/30 p-3.5 flex items-center justify-between gap-3 shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex flex-col items-center justify-center shrink-0">
                      <HandCoins className="w-4 h-4" />
                      <span className="text-[9px] font-black leading-none mt-0.5">#{e.voucher_number}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {b ? `خزينة ${b.name}` : 'الصندوق العام'}
                      </p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-bold truncate">
                        المستلم: {e.paid_to || 'أصحاب العمارة'}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatDateArabic(e.expense_date)} • {paymentMethodLabel(e.payment_method)}
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-black text-amber-600 dark:text-amber-400">
                      {formatMoney(e.amount, cur)}
                    </p>
                    <span className="text-[10px] font-bold text-slate-400">عرض سند التسليم</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : expenses.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-400">
          لا توجد مصروفات أو صيانة مسجلة في هذا النطاق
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
                    aria-label="حذف المصروف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Zero-Out / Owner Payout Modal */}
      {settleTarget && (
        <div className="no-print fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmZeroOut}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-black/15 flex items-center justify-center shrink-0">
                  <HandCoins className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black truncate">تصفير خزينة {settleTarget.buildingName}</h3>
                  <p className="text-xs font-bold opacity-85">
                    الرصيد الحالي: {formatMoney(settleTarget.currentBalance, cur)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="w-8 h-8 rounded-xl bg-black/15 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                سيتم تصفير رصيد خزينة هذه العمارة إلى <strong>0 {cur}</strong> وإصدار <strong>سند تسليم رسمي</strong>{' '}
                لأصحاب العمارة، مع الحفاظ الكامل على سجل إيجارات المستأجرين وحالتهم (أخضر مخلص) بدون أي حذف.
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">المبلغ المسلّم ({cur}) *</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    max={settleTarget.currentBalance}
                    required
                    value={sAmount}
                    onChange={(e) => setSAmount(e.target.value)}
                    className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-base font-black text-amber-600 dark:text-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => setSAmount(String(settleTarget.currentBalance))}
                    className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 underline"
                  >
                    تعبئة كامل الرصيد لتصفير الخزينة (0)
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">تاريخ التسليم</label>
                  <input
                    type="date"
                    required
                    value={sDate}
                    onChange={(e) => setSDate(e.target.value)}
                    className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">اسم المستلم (صاحب العمارة) *</label>
                  <input
                    type="text"
                    required
                    value={sOwnerName}
                    onChange={(e) => setSOwnerName(e.target.value)}
                    placeholder="اسم صاحب العمارة أو الوكيل"
                    className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">طريقة التسليم</label>
                  <select
                    value={sMethod}
                    onChange={(e) => setSMethod(e.target.value as Exclude<PaymentMethod, 'check'>)}
                    className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                  >
                    <option value="cash">نقداً (كاش)</option>
                    <option value="bank_transfer">تحويل مصرفي</option>
                    <option value="card">بطاقة مصرفية</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">البيان</label>
                <input
                  type="text"
                  required
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">ملاحظات إضافية (اختياري)</label>
                <input
                  type="text"
                  value={sNotes}
                  onChange={(e) => setSNotes(e.target.value)}
                  placeholder="مثال: تم التسليم بحضور الشاهد أو رقم الحوالة"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>تأكيد التصفير وإصدار سند التسليم</span>
              </button>
            </div>
          </form>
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

            {activeBuildings.length > 0 && !rTenantId && (
              <div>
                <label className="block text-xs font-bold mb-1">خزينة العمارة</label>
                <select
                  value={rBuildingId}
                  onChange={(e) => setRBuildingId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  <option value="">الصندوق العام</option>
                  {activeBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      خزينة {b.name}
                    </option>
                  ))}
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
              <h3 className="text-base font-black text-rose-500">تسجيل مصروف / صيانة عمارة</h3>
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
                  onChange={(e) => setECategory(e.target.value as Exclude<ExpenseCategory, 'owner_payout'>)}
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
                <label className="block text-xs font-bold mb-1">يُخصم من خزينة</label>
                <select
                  value={eBuildingId}
                  onChange={(e) => setEBuildingId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-bold"
                >
                  <option value="">الصندوق العام</option>
                  {activeBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      خزينة {b.name}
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
        message="هل أنت متأكد من حذف سند الصرف هذا؟ سيتم إعادة الرصيد إلى خزينة العمارة تلقائياً."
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
