import React, { useEffect, useState } from 'react';
import { Banknote, Calendar, CheckCircle2, CreditCard, ReceiptText, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PaymentMethod, VoucherType } from '../types';
import { formatMoney, formatMonthArabic, getTodayISO } from '../utils/format';

export const QuickCollectModal: React.FC = () => {
  const {
    quickCollectItem,
    setQuickCollectItem,
    selectedMonth,
    dataset,
    createReceiptVoucher,
    setActiveVoucherPreview,
  } = useApp();

  const [rentMonth, setRentMonth] = useState(selectedMonth);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [voucherType, setVoucherType] = useState<VoucherType>('rent');
  const [receivedBy, setReceivedBy] = useState(dataset.settings.owner_name || 'الإدارة');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!quickCollectItem) return;
    setRentMonth(selectedMonth);
    const suggested =
      quickCollectItem.remainingForMonth > 0
        ? quickCollectItem.remainingForMonth
        : quickCollectItem.expectedRent;
    setAmount(suggested > 0 ? String(suggested) : '');
    setPaymentDate(getTodayISO());
    setPaymentMethod('cash');
    setVoucherType('rent');
    setReceivedBy(dataset.settings.owner_name || 'الإدارة');
    setNotes('');
  }, [quickCollectItem, selectedMonth, dataset.settings.owner_name]);

  if (!quickCollectItem || !quickCollectItem.tenant) return null;

  const { unit, building, tenant } = quickCollectItem;
  const unitLabel = building ? `${building.name} - ${unit.unit_number}` : unit.unit_number;
  const cur = dataset.settings.currency;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number.parseFloat(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) return;

    setSubmitting(true);
    try {
      const voucher = await createReceiptVoucher({
        tenant_id: tenant.id,
        unit_id: unit.id,
        building_id: building?.id || unit.building_id || null,
        payer_name: tenant.full_name,
        unit_label: unitLabel,
        voucher_type: voucherType,
        rent_month: rentMonth,
        amount: numAmount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        received_by: receivedBy,
        notes,
      });
      setQuickCollectItem(null);
      setActiveVoucherPreview(voucher);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border-t sm:border border-slate-200 dark:border-slate-700 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-gradient-to-l from-emerald-600 to-teal-700 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black truncate">قبض إيجار وإصدار سند صندوق</h2>
              <p className="text-xs text-emerald-100 truncate">
                {tenant.full_name} • {unitLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQuickCollectItem(null)}
            className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Quick Status Info */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">الإيجار الشهري</p>
              <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                {formatMoney(quickCollectItem.expectedRent, cur)}
              </p>
            </div>
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-3">
              <p className="text-[11px] text-rose-600 dark:text-rose-400">المتبقي لـ {formatMonthArabic(selectedMonth)}</p>
              <p className="text-sm font-black text-rose-600 dark:text-rose-400 mt-0.5">
                {formatMoney(quickCollectItem.remainingForMonth, cur)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                المبلغ المقبوض ({cur})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-3 text-base font-black text-emerald-600 dark:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="0"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                عن شهر الإيجار
              </label>
              <input
                type="month"
                required
                value={rentMonth}
                onChange={(e) => setRentMonth(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>تاريخ الدفعة</span>
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">نوع القبض</label>
              <select
                value={voucherType}
                onChange={(e) => setVoucherType(e.target.value as VoucherType)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="rent">إيجار شهري</option>
                <option value="deposit">تأمين / ضمان</option>
                <option value="utilities">كهرباء / مياه</option>
                <option value="other">إيراد آخر</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">طريقة الدفع</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'cash', label: 'نقداً (الصندوق)', icon: Banknote },
                  { id: 'bank_transfer', label: 'تحويل مصرفي', icon: CreditCard },
                  { id: 'card', label: 'بطاقة مصرفية', icon: CreditCard },
                  { id: 'check', label: 'صك مصرفي', icon: ReceiptText },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">المستلم</label>
              <input
                type="text"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="اسم أمين الصندوق أو المالك"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">ملاحظات (اختياري)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="رقم إيصال التحويل أو ملاحظة"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>{submitting ? 'جاري الإصدار...' : 'تأكيد القبض وإصدار سند الصندوق'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
