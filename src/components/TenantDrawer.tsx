import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  IdCard,
  LogOut,
  MessageCircle,
  Phone,
  ReceiptText,
  Shield,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DepositStatus } from '../types';
import { getLastPaymentForTenant, getTenantMonthlyLedger } from '../utils/calculations';
import {
  buildWhatsAppUrl,
  formatDateArabic,
  formatMoney,
  formatMonthArabic,
  getCurrentMonthISO,
  getTodayISO,
  paymentMethodLabel,
} from '../utils/format';

export const TenantDrawer: React.FC = () => {
  const {
    activeTenantDrawerId,
    setActiveTenantDrawerId,
    dataset,
    setQuickCollectItem,
    setSelectedMonth,
    setActiveVoucherPreview,
    endTenantContract,
    board,
  } = useApp();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutDate, setCheckoutDate] = useState(getTodayISO());
  const [depositStatus, setDepositStatus] = useState<DepositStatus>('returned');
  const [checkoutNotes, setCheckoutNotes] = useState('');

  const tenant = useMemo(
    () => dataset.tenants.find((t) => t.id === activeTenantDrawerId && !t.deleted_at),
    [dataset.tenants, activeTenantDrawerId]
  );

  const unit = useMemo(
    () => (tenant ? dataset.units.find((u) => u.id === tenant.unit_id) : undefined),
    [dataset.units, tenant]
  );

  const building = useMemo(
    () => (unit ? dataset.buildings.find((b) => b.id === unit.building_id) : undefined),
    [dataset.buildings, unit]
  );

  const ledger = useMemo(() => {
    if (!tenant) return [];
    return getTenantMonthlyLedger(tenant, dataset.receipt_vouchers, getCurrentMonthISO()).reverse();
  }, [tenant, dataset.receipt_vouchers]);

  const tenantVouchers = useMemo(() => {
    if (!tenant) return [];
    return dataset.receipt_vouchers
      .filter((v) => !v.deleted_at && v.tenant_id === tenant.id)
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.voucher_number - a.voucher_number);
  }, [tenant, dataset.receipt_vouchers]);

  const lastPayment = useMemo(
    () => (tenant ? getLastPaymentForTenant(tenant.id, dataset.receipt_vouchers) : null),
    [tenant, dataset.receipt_vouchers]
  );

  if (!tenant) return null;

  const cur = dataset.settings.currency;
  const totalPaidAll = tenantVouchers
    .filter((v) => v.voucher_type === 'rent')
    .reduce((s, v) => s + Number(v.amount || 0), 0);
  const totalArrears = ledger
    .filter((r) => r.month <= getCurrentMonthISO())
    .reduce((s, r) => s + r.remaining, 0);

  const unitLabel = building && unit ? `${building.name} - ${unit.unit_number}` : unit?.unit_number || 'وحدة';

  const handleQuickCollectForMonth = (monthISO: string) => {
    setSelectedMonth(monthISO);
    const matchingBoard = board.find((b) => b.tenant?.id === tenant.id);
    if (matchingBoard) {
      setQuickCollectItem(matchingBoard);
    } else if (unit) {
      const monthRow = ledger.find((r) => r.month === monthISO);
      setQuickCollectItem({
        unit,
        building,
        tenant,
        status: monthRow?.status || 'unpaid',
        expectedRent: tenant.monthly_rent,
        paidForMonth: monthRow?.paid || 0,
        remainingForMonth: monthRow?.remaining ?? tenant.monthly_rent,
        lastPaymentDate: lastPayment?.payment_date || null,
        lastPaymentAmount: lastPayment?.amount || null,
        lastPaymentMonth: lastPayment?.rent_month || null,
        lastVoucherNumber: lastPayment?.voucher_number || null,
        totalArrears,
        unpaidMonthsCount: ledger.filter((r) => r.remaining > 0).length,
        daysUntilCheckout: null,
      });
    }
  };

  const openWhatsAppReminder = () => {
    const msg = dataset.settings.whatsapp_reminder_template
      .replace(/\{name\}/g, tenant.full_name)
      .replace(/\{unit\}/g, unitLabel)
      .replace(/\{month\}/g, formatMonthArabic(getCurrentMonthISO()))
      .replace(/\{amount\}/g, String(totalArrears > 0 ? totalArrears : tenant.monthly_rent))
      .replace(/\{currency\}/g, cur);
    const url = buildWhatsAppUrl(tenant.phone, msg);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleConfirmCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    await endTenantContract(tenant.id, checkoutDate, depositStatus, checkoutNotes || tenant.notes);
    setCheckoutOpen(false);
  };

  return (
    <div className="no-print fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border-t sm:border border-slate-200 dark:border-slate-700 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-l from-slate-900 to-surface-800 text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black truncate">{tenant.full_name}</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  tenant.status === 'active'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-600/40 text-slate-300'
                }`}
              >
                {tenant.status === 'active' ? 'عقد نشط' : 'عقد منتهي'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5 truncate">{unitLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTenantDrawerId(null)}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Quick Contact & Collect Actions */}
          <div className="grid grid-cols-3 gap-2">
            {tenant.phone ? (
              <a
                href={`tel:${tenant.phone}`}
                className="py-2.5 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-400 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4" />
                <span>اتصال</span>
              </a>
            ) : (
              <div className="py-2.5 rounded-2xl bg-slate-100 dark:bg-surface-800 text-slate-400 font-bold text-xs flex items-center justify-center">
                لا يوجد هاتف
              </div>
            )}

            <button
              type="button"
              disabled={!tenant.phone}
              onClick={openWhatsAppReminder}
              className="py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 disabled:opacity-40 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>واتساب</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickCollectForMonth(getCurrentMonthISO())}
              className="py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md"
            >
              <Banknote className="w-4 h-4" />
              <span>قبض دفعة</span>
            </button>
          </div>

          {/* Financial KPIs */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">الإيجار الشهري</p>
              <p className="text-sm font-black mt-0.5">{formatMoney(tenant.monthly_rent, cur)}</p>
            </div>
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-2.5 text-center">
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">إجمالي المدفوع</p>
              <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatMoney(totalPaidAll, cur)}
              </p>
            </div>
            <div
              className={`rounded-2xl border p-2.5 text-center ${
                totalArrears > 0
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              <p className="text-[10px] font-bold">المتأخرات</p>
              <p className="text-sm font-black mt-0.5">
                {totalArrears > 0 ? formatMoney(totalArrears, cur) : 'مخلص ✓'}
              </p>
            </div>
          </div>

          {/* Tenant Details Card */}
          <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 p-3.5 space-y-2 text-xs">
            <h3 className="font-black text-slate-900 dark:text-white text-sm mb-2">بيانات المستأجر والعقد</h3>
            <div className="grid grid-cols-2 gap-y-2 gap-x-3">
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>الدخول: </span>
                <strong className="text-slate-900 dark:text-white">{formatDateArabic(tenant.check_in_date)}</strong>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>الخروج: </span>
                <strong className="text-slate-900 dark:text-white">
                  {tenant.check_out_date ? formatDateArabic(tenant.check_out_date) : 'عقد مفتوح'}
                </strong>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <CreditCard className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>آخر دفعة: </span>
                <strong className="text-slate-900 dark:text-white">
                  {lastPayment ? formatDateArabic(lastPayment.payment_date) : 'لا توجد'}
                </strong>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Shield className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>التأمين: </span>
                <strong className="text-slate-900 dark:text-white">
                  {formatMoney(tenant.deposit_amount, cur)}
                </strong>
              </div>
              {tenant.phone && (
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span dir="ltr">{tenant.phone}</span>
                </div>
              )}
              {tenant.id_number && (
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <IdCard className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{tenant.id_number}</span>
                </div>
              )}
              {tenant.occupation && (
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{tenant.occupation}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>الأفراد: {tenant.family_size} • استحقاق يوم {tenant.due_day}</span>
              </div>
            </div>
            {tenant.notes && (
              <p className="pt-2 border-t border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                ملاحظة: {tenant.notes}
              </p>
            )}
          </div>

          {/* Monthly Green / Red Ledger */}
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white mb-2">
              سجل شهور الإيجار (الأخضر مخلص • الأحمر غير مخلص)
            </h3>
            <div className="space-y-2">
              {ledger.map((row) => (
                <div
                  key={row.month}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${
                    row.status === 'paid'
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : row.status === 'partial'
                        ? 'bg-amber-500/10 border-amber-500/30'
                        : 'bg-rose-500/10 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {row.status === 'paid' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 dark:text-white">
                        {formatMonthArabic(row.month)}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        مدفوع: {formatMoney(row.paid, cur)} / {formatMoney(row.expected, cur)}
                      </p>
                    </div>
                  </div>

                  {row.status === 'paid' ? (
                    row.vouchers[0] && (
                      <button
                        type="button"
                        onClick={() => setActiveVoucherPreview(row.vouchers[0])}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                      >
                        سند #{row.vouchers[0].voucher_number}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleQuickCollectForMonth(row.month)}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black shrink-0"
                    >
                      قبض {formatMoney(row.remaining, cur)}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* All Receipt Vouchers for Tenant */}
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white mb-2">
              سندات القبض الصادرة ({tenantVouchers.length})
            </h3>
            {tenantVouchers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4 rounded-2xl bg-slate-50 dark:bg-surface-800">
                لم تصدر سندات قبض لهذا المستأجر بعد
              </p>
            ) : (
              <div className="space-y-2">
                {tenantVouchers.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveVoucherPreview(v)}
                    className="w-full text-right rounded-2xl bg-slate-50 dark:bg-surface-800 hover:bg-slate-100 dark:hover:bg-surface-700 border border-slate-200 dark:border-slate-700/70 p-3 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                        <ReceiptText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          سند #{v.voucher_number} • {formatMonthArabic(v.rent_month)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateArabic(v.payment_date)} • {paymentMethodLabel(v.payment_method)}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                      {formatMoney(v.amount, cur)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* End Contract / Checkout Section */}
          {tenant.status === 'active' && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              {!checkoutOpen ? (
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(true)}
                  className="w-full py-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل خروج المستأجر وإنهاء العقد</span>
                </button>
              ) : (
                <form
                  onSubmit={handleConfirmCheckout}
                  className="rounded-2xl bg-rose-500/5 border border-rose-500/30 p-3.5 space-y-3"
                >
                  <h4 className="text-xs font-black text-rose-600 dark:text-rose-400">تأكيد خروج المستأجر وإخلاء الوحدة</h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">تاريخ الخروج الفعلي</label>
                      <input
                        type="date"
                        required
                        value={checkoutDate}
                        onChange={(e) => setCheckoutDate(e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">حالة مبلغ التأمين</label>
                      <select
                        value={depositStatus}
                        onChange={(e) => setDepositStatus(e.target.value as DepositStatus)}
                        className="w-full rounded-xl bg-white dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-bold"
                      >
                        <option value="returned">تم رد التأمين للمستأجر</option>
                        <option value="deducted">تم خصمه (صيانة/متأخرات)</option>
                        <option value="held">لا يزال محتجزاً</option>
                        <option value="none">لا يوجد تأمين</option>
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={checkoutNotes}
                    onChange={(e) => setCheckoutNotes(e.target.value)}
                    placeholder="ملاحظات الإخلاء أو قراءة العداد عند الخروج"
                    className="w-full rounded-xl bg-white dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs"
                    >
                      تأكيد الخروج والإخلاء
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-surface-700 text-xs font-bold"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
