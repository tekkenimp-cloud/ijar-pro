import React, { useRef, useState } from 'react';
import { Building2, MessageCircle, Printer, Share2, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { shareVoucherImage } from '../services/exportService';
import {
  amountToArabicWords,
  buildWhatsAppUrl,
  formatDateArabic,
  formatMoney,
  formatMonthArabic,
  paymentMethodLabel,
  voucherTypeLabel,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

export const ReceiptVoucherModal: React.FC = () => {
  const { activeVoucherPreview, setActiveVoucherPreview, dataset, deleteReceiptVoucher, showToast } = useApp();
  const voucherRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!activeVoucherPreview) return null;

  const v = activeVoucherPreview;
  const s = dataset.settings;
  const tenant = v.tenant_id ? dataset.tenants.find((t) => t.id === v.tenant_id) : undefined;
  const words = amountToArabicWords(v.amount, s.currency);

  const handleSharePng = async () => {
    if (!voucherRef.current) return;
    setSharing(true);
    try {
      const mode = await shareVoucherImage(voucherRef.current, v.voucher_number);
      showToast(mode === 'shared' ? 'تمت مشاركة صورة سند القبض' : 'تم حفظ صورة سند القبض على جهازك');
    } catch {
      showToast('تعذر إنشاء صورة السند', 'error');
    } finally {
      setSharing(false);
    }
  };

  const handleWhatsAppText = () => {
    const msg = [
      `✅ *سند قبض صندوق رقم #${v.voucher_number}*`,
      `🏢 ${s.office_name}`,
      `────────────────────`,
      `👤 المستأجر / الدافع: ${v.payer_name}`,
      v.unit_label ? `🏠 الوحدة: ${v.unit_label}` : '',
      `💰 المبلغ المقبوض: ${formatMoney(v.amount, s.currency)}`,
      `📝 بالحروف: ${words}`,
      `📌 البيان: ${voucherTypeLabel(v.voucher_type)} — عن شهر ${formatMonthArabic(v.rent_month)}`,
      `💳 طريقة الدفع: ${paymentMethodLabel(v.payment_method)}`,
      `📅 تاريخ الدفعة: ${formatDateArabic(v.payment_date)}`,
      v.notes ? `🗒️ ملاحظات: ${v.notes}` : '',
      `────────────────────`,
      s.receipt_footer,
    ]
      .filter(Boolean)
      .join('\n');

    const waUrl = tenant?.phone
      ? buildWhatsAppUrl(tenant.phone, msg)
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-lg my-auto">
        {/* Close bar (no-print) */}
        <div className="no-print flex items-center justify-between mb-2.5 px-1 text-white">
          <span className="text-sm font-black">معاينة سند قبض الصندوق #{v.voucher_number}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="p-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition-colors"
              title="إلغاء وحذف السند"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveVoucherPreview(null)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official White Paper Voucher (Crisp for PNG Share & A4 Print) */}
        <div
          ref={voucherRef}
          dir="rtl"
          className="print-sheet rounded-3xl bg-white text-slate-900 border-2 border-emerald-700/30 shadow-2xl overflow-hidden"
        >
          {/* Voucher Top Band */}
          <div className="bg-gradient-to-l from-emerald-800 to-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {s.logo_data_url ? (
                <img
                  src={s.logo_data_url}
                  alt={s.office_name}
                  className="w-12 h-12 rounded-2xl object-cover bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/25 border border-emerald-400/40 flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6 text-emerald-300" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-black truncate">{s.office_name}</h2>
                <p className="text-[11px] text-emerald-200 truncate">{s.office_subtitle}</p>
                {(s.phone || s.address) && (
                  <p className="text-[10px] text-slate-300 truncate mt-0.5">
                    {[s.phone, s.address].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
            </div>

            <div className="text-left shrink-0 bg-white/10 border border-white/20 rounded-2xl px-3 py-2">
              <p className="text-[10px] text-emerald-200 font-bold">سند قبض صندوق</p>
              <p className="text-lg font-black tracking-wide leading-tight" dir="ltr">
                #{v.voucher_number}
              </p>
            </div>
          </div>

          {/* Voucher Body */}
          <div className="p-5 space-y-3.5">
            {/* Amount Box + Date */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dashed border-slate-300">
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-500/40 px-4 py-2.5">
                <p className="text-[11px] font-bold text-emerald-800">المبلغ المقبوض</p>
                <p className="text-2xl font-black text-emerald-700 leading-tight">
                  {formatMoney(v.amount, s.currency)}
                </p>
              </div>
              <div className="text-right sm:text-left space-y-1 text-xs">
                <div>
                  <span className="text-slate-500 font-semibold">تاريخ الدفعة: </span>
                  <span className="font-black text-slate-900">{formatDateArabic(v.payment_date)}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">طريقة القبض: </span>
                  <span className="font-black text-slate-900">{paymentMethodLabel(v.payment_method)}</span>
                </div>
              </div>
            </div>

            {/* Formal Arabic Lines */}
            <div className="space-y-2.5 text-sm">
              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">استلمنا من السيد:</span>
                <span className="font-black text-slate-900">{v.payer_name}</span>
              </div>

              {v.unit_label && (
                <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-500 shrink-0 w-28">العقار / الوحدة:</span>
                  <span className="font-bold text-slate-800">{v.unit_label}</span>
                </div>
              )}

              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">مبلغاً وقدره:</span>
                <span className="font-bold text-emerald-800 bg-emerald-50/70 px-2 py-0.5 rounded-lg">{words}</span>
              </div>

              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">وذلك عن:</span>
                <span className="font-bold text-slate-900">
                  {voucherTypeLabel(v.voucher_type)} — شهر {formatMonthArabic(v.rent_month)}
                </span>
              </div>

              {v.notes && (
                <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-500 shrink-0 w-28">ملاحظات:</span>
                  <span className="text-slate-700 font-semibold">{v.notes}</span>
                </div>
              )}
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-2 gap-4 pt-4 mt-2 border-t border-slate-200 text-center">
              <div>
                <p className="text-[11px] font-bold text-slate-500">أمين الصندوق / المستلم</p>
                <p className="text-sm font-black text-slate-900 mt-1">{v.received_by || 'الإدارة'}</p>
                <div className="mt-4 mx-auto w-28 border-b border-dotted border-slate-400" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-500">توقيع الدافع / الختم</p>
                <p className="text-xs font-semibold text-emerald-700 mt-1">تم الاستلام ✓</p>
                <div className="mt-4 mx-auto w-28 border-b border-dotted border-slate-400" />
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              {s.receipt_footer}
            </p>
          </div>
        </div>

        {/* Action Buttons (no-print) */}
        <div className="no-print grid grid-cols-3 gap-2 mt-3">
          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleSharePng()}
            className="py-3 px-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>{sharing ? 'جاري...' : 'مشاركة صورة'}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppText}
            className="py-3 px-2 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 font-black text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>إرسال واتساب</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="py-3 px-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex flex-col items-center justify-center gap-1 border border-slate-700 active:scale-95 transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة PDF</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmDelete}
        title="إلغاء سند القبض"
        message={`هل أنت متأكد من إلغاء وحذف سند القبض رقم #${v.voucher_number} بقيمة ${formatMoney(v.amount, s.currency)}؟ سيُعاد تحديث حالة دفع المستأجر تلقائياً.`}
        confirmLabel="نعم، إلغاء السند"
        onConfirm={async () => {
          await deleteReceiptVoucher(v.id);
          setConfirmDelete(false);
          setActiveVoucherPreview(null);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
