import React, { useRef, useState } from 'react';
import { Building2, MessageCircle, Printer, Share2, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { shareVoucherImage } from '../services/exportService';
import { amountToArabicWords, formatDateArabic, formatMoney, paymentMethodLabel } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

export const SettlementVoucherModal: React.FC = () => {
  const { activeSettlementPreview, setActiveSettlementPreview, dataset, deleteExpenseVoucher, showToast } = useApp();
  const voucherRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!activeSettlementPreview) return null;

  const e = activeSettlementPreview;
  const s = dataset.settings;
  const building = e.building_id ? dataset.buildings.find((b) => b.id === e.building_id) : undefined;
  const words = amountToArabicWords(e.amount, s.currency);

  const handleSharePng = async () => {
    if (!voucherRef.current) return;
    setSharing(true);
    try {
      const mode = await shareVoucherImage(voucherRef.current, e.voucher_number);
      showToast(mode === 'shared' ? 'تمت مشاركة صورة سند التسليم' : 'تم حفظ صورة سند التسليم على جهازك');
    } catch {
      showToast('تعذر إنشاء صورة السند', 'error');
    } finally {
      setSharing(false);
    }
  };

  const handleWhatsAppText = () => {
    const msg = [
      `✅ *سند تسليم وتصفير خزينة رقم #${e.voucher_number}*`,
      `🏢 ${s.office_name}`,
      `────────────────────`,
      building ? `🏗️ العمارة / العقار: ${building.name}` : '🏗️ الصندوق العام',
      e.paid_to ? `👤 المستلم (صاحب العمارة): ${e.paid_to}` : '',
      `💰 المبلغ المسلّم: ${formatMoney(e.amount, s.currency)}`,
      `📝 بالحروف: ${words}`,
      `📌 البيان: ${e.description}`,
      `💳 طريقة التسليم: ${paymentMethodLabel(e.payment_method)}`,
      `📅 التاريخ: ${formatDateArabic(e.expense_date)}`,
      e.notes ? `🗒️ ملاحظات: ${e.notes}` : '',
      `────────────────────`,
      s.receipt_footer,
    ]
      .filter(Boolean)
      .join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-lg my-auto">
        <div className="no-print flex items-center justify-between mb-2.5 px-1 text-white">
          <span className="text-sm font-black">سند تسليم وتصفير خزينة #{e.voucher_number}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="p-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition-colors"
              title="إلغاء وحذف سند التصفير (يرجع الرصيد للخزينة)"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveSettlementPreview(null)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official White Paper Owner Handover / Settlement Voucher */}
        <div
          ref={voucherRef}
          dir="rtl"
          className="print-sheet rounded-3xl bg-white text-slate-900 border-2 border-amber-600/35 shadow-2xl overflow-hidden"
        >
          <div className="bg-gradient-to-l from-amber-700 via-amber-800 to-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {s.logo_data_url ? (
                <img
                  src={s.logo_data_url}
                  alt={s.office_name}
                  className="w-12 h-12 rounded-2xl object-cover bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6 text-amber-200" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-black truncate">{s.office_name}</h2>
                <p className="text-[11px] text-amber-200 truncate">سند تسليم عوائد وتصفير خزينة عمارة</p>
                {(s.phone || s.address) && (
                  <p className="text-[10px] text-slate-200 truncate mt-0.5">
                    {[s.phone, s.address].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
            </div>

            <div className="text-left shrink-0 bg-white/10 border border-white/20 rounded-2xl px-3 py-2">
              <p className="text-[10px] text-amber-200 font-bold">سند تسليم خزينة</p>
              <p className="text-lg font-black tracking-wide leading-tight" dir="ltr">
                #{e.voucher_number}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dashed border-slate-300">
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-500/40 px-4 py-2.5">
                <p className="text-[11px] font-bold text-amber-900">المبلغ المسلّم من الخزينة</p>
                <p className="text-2xl font-black text-amber-700 leading-tight">
                  {formatMoney(e.amount, s.currency)}
                </p>
              </div>
              <div className="text-right sm:text-left space-y-1 text-xs">
                <div>
                  <span className="text-slate-500 font-semibold">تاريخ التسليم: </span>
                  <span className="font-black text-slate-900">{formatDateArabic(e.expense_date)}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">طريقة التسليم: </span>
                  <span className="font-black text-slate-900">{paymentMethodLabel(e.payment_method)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">خزينة العمارة:</span>
                <span className="font-black text-slate-900">{building?.name || 'الصندوق العام'}</span>
              </div>

              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">المستلم (المالك):</span>
                <span className="font-black text-slate-900">{e.paid_to || building?.owner_name || 'صاحب العمارة'}</span>
              </div>

              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">مبلغاً وقدره:</span>
                <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-lg">{words}</span>
              </div>

              <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-500 shrink-0 w-28">البيان:</span>
                <span className="font-bold text-slate-900">{e.description}</span>
              </div>

              {e.notes && (
                <div className="flex items-baseline gap-2 border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-500 shrink-0 w-28">ملاحظات:</span>
                  <span className="text-slate-700 font-semibold">{e.notes}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 mt-2 border-t border-slate-200 text-center">
              <div>
                <p className="text-[11px] font-bold text-slate-500">المسلّم (إدارة الإيجارات)</p>
                <p className="text-sm font-black text-slate-900 mt-1">{s.owner_name || s.office_name}</p>
                <div className="mt-4 mx-auto w-28 border-b border-dotted border-slate-400" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-500">توقيع المستلم (صاحب العمارة)</p>
                <p className="text-xs font-semibold text-amber-700 mt-1">تم الاستلام وتصفية الخزينة ✓</p>
                <div className="mt-4 mx-auto w-28 border-b border-dotted border-slate-400" />
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              {s.receipt_footer}
            </p>
          </div>
        </div>

        <div className="no-print grid grid-cols-3 gap-2 mt-3">
          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleSharePng()}
            className="py-3 px-2 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95 transition-all"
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
        title="التراجع عن تصفير الخزينة"
        message={`هل تريد إلغاء سند التسليم رقم #${e.voucher_number} بقيمة ${formatMoney(e.amount, s.currency)}؟ سيعود المبلغ تلقائياً إلى رصيد خزينة العمارة.`}
        confirmLabel="نعم، إلغاء وإرجاع الرصيد"
        onConfirm={async () => {
          await deleteExpenseVoucher(e.id);
          setConfirmDelete(false);
          setActiveSettlementPreview(null);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
