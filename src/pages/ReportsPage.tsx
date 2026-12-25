import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Building2,
  Clock,
  FileSpreadsheet,
  MessageCircle,
  Printer,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportRentBoardToExcel } from '../services/exportService';
import { computeMonthlySummary, computeUnitBoard } from '../utils/calculations';
import {
  buildWhatsAppUrl,
  formatDateArabic,
  formatMoney,
  formatMonthArabic,
  shiftMonth,
} from '../utils/format';

export const ReportsPage: React.FC = () => {
  const {
    dataset,
    board,
    summary,
    buildingTreasuries,
    selectedMonth,
    setQuickCollectItem,
    setActiveTenantDrawerId,
    showToast,
  } = useApp();

  const cur = dataset.settings.currency;

  const unpaidItems = useMemo(
    () => board.filter((b) => b.tenant && (b.status === 'unpaid' || b.status === 'partial' || b.totalArrears > 0)),
    [board]
  );

  const expiringItems = useMemo(
    () =>
      board
        .filter((b) => b.daysUntilCheckout !== null && b.daysUntilCheckout <= 30)
        .sort((a, b) => (a.daysUntilCheckout ?? 999) - (b.daysUntilCheckout ?? 999)),
    [board]
  );

  const buildingStats = useMemo(() => {
    const activeBuildings = dataset.buildings.filter((b) => !b.deleted_at);
    return activeBuildings.map((b) => {
      const items = board.filter((i) => i.unit.building_id === b.id);
      const occupied = items.filter((i) => i.status !== 'vacant');
      const paidCnt = occupied.filter((i) => i.status === 'paid').length;
      const expected = occupied.reduce((s, i) => s + i.expectedRent, 0);
      const collected = occupied.reduce((s, i) => s + Math.min(i.paidForMonth, i.expectedRent), 0);
      const remaining = occupied.reduce((s, i) => s + i.remainingForMonth, 0);
      const expenses = dataset.cashbox_expenses
        .filter((e) => !e.deleted_at && e.building_id === b.id && e.expense_date.slice(0, 7) === selectedMonth)
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      return {
        building: b,
        totalUnits: items.length,
        occupiedCount: occupied.length,
        paidCnt,
        expected,
        collected,
        remaining,
        expenses,
        net: collected - expenses,
      };
    });
  }, [dataset.buildings, dataset.cashbox_expenses, board, selectedMonth]);

  const sixMonthTrend = useMemo(() => {
    const months = [-5, -4, -3, -2, -1, 0].map((d) => shiftMonth(selectedMonth, d));
    return months.map((m) => {
      const mBoard = computeUnitBoard(
        dataset.buildings,
        dataset.units,
        dataset.tenants,
        dataset.receipt_vouchers,
        m
      );
      const mSum = computeMonthlySummary(mBoard, dataset.receipt_vouchers, dataset.cashbox_expenses, m);
      return {
        month: m,
        label: formatMonthArabic(m).split(' ')[0],
        collected: mSum.cashboxInMonth,
        expenses: mSum.cashboxOutMonth,
      };
    });
  }, [dataset, selectedMonth]);

  const maxTrendVal = Math.max(1, ...sixMonthTrend.map((x) => Math.max(x.collected, x.expenses)));

  const handleExportExcel = async () => {
    try {
      await exportRentBoardToExcel(
        board,
        dataset.receipt_vouchers,
        dataset.cashbox_expenses,
        selectedMonth,
        dataset.settings.office_name,
        buildingTreasuries
      );
      showToast('تم تصدير تقرير Excel الشامل بنجاح');
    } catch {
      showToast('تعذر تصدير ملف Excel', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Export Actions */}
      <div className="no-print grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => void handleExportExcel()}
          className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>تصدير Excel شامل</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="py-3 px-3 rounded-2xl bg-slate-900 dark:bg-surface-800 hover:bg-slate-800 text-white border border-slate-700 font-black text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <Printer className="w-4 h-4" />
          <span>طباعة تقرير PDF</span>
        </button>
      </div>

      {/* Print Header */}
      <div className="print-only text-center border-b border-slate-300 pb-3 mb-4">
        <h1 className="text-xl font-black">{dataset.settings.office_name}</h1>
        <p className="text-sm">التقرير المالي وحالة الإيجارات — {formatMonthArabic(selectedMonth)}</p>
      </div>

      {/* Monthly Net Summary */}
      <div className="print-sheet rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span>ملخص {formatMonthArabic(selectedMonth)}</span>
          </h2>
          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
            التحصيل: {summary.collectionRate}%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-3">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">مقبوضات الصندوق</p>
            <p className="text-sm font-black mt-0.5">{formatMoney(summary.cashboxInMonth, cur)}</p>
          </div>
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-3">
            <p className="text-[11px] text-rose-700 dark:text-rose-400 font-bold">مصروفات الشهر</p>
            <p className="text-sm font-black mt-0.5">{formatMoney(summary.cashboxOutMonth, cur)}</p>
          </div>
          <div className="rounded-2xl bg-sky-500/10 border border-sky-500/20 p-3">
            <p className="text-[11px] text-sky-700 dark:text-sky-400 font-bold">صافي الشهر</p>
            <p className="text-sm font-black mt-0.5">{formatMoney(summary.netCashMonth, cur)}</p>
          </div>
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3">
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-bold">المتبقي غير المحصل</p>
            <p className="text-sm font-black mt-0.5">{formatMoney(summary.remainingRentTotal, cur)}</p>
          </div>
        </div>
      </div>

      {/* 6-Month Visual Bar Chart */}
      <div className="print-sheet rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4">
        <h3 className="text-sm font-black mb-3">أداء الصندوق لآخر 6 أشهر</h3>
        <div className="grid grid-cols-6 gap-2 items-end h-36 pt-2">
          {sixMonthTrend.map((m) => {
            const hIn = Math.max(4, Math.round((m.collected / maxTrendVal) * 100));
            const hOut = Math.max(m.expenses > 0 ? 4 : 0, Math.round((m.expenses / maxTrendVal) * 100));
            return (
              <div key={m.month} className="flex flex-col items-center h-full justify-end gap-1">
                <div className="w-full flex items-end justify-center gap-1 flex-1">
                  <div
                    className="w-3.5 rounded-t-lg bg-emerald-500 transition-all"
                    style={{ height: `${hIn}%` }}
                    title={`مقبوضات: ${formatMoney(m.collected, cur)}`}
                  />
                  {hOut > 0 && (
                    <div
                      className="w-2.5 rounded-t-lg bg-rose-500/80 transition-all"
                      style={{ height: `${hOut}%` }}
                      title={`مصروفات: ${formatMoney(m.expenses, cur)}`}
                    />
                  )}
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate max-w-full">
                  {m.label}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-4 mt-2.5 text-[11px] font-bold text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" />
            مقبوضات
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-rose-500 inline-block" />
            مصروفات
          </span>
        </div>
      </div>

      {/* Building Breakdown */}
      {buildingStats.length > 0 && (
        <div className="print-sheet rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <h3 className="text-sm font-black flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-emerald-500" />
            <span>تقرير الدخل حسب العمارة</span>
          </h3>
          <div className="space-y-2">
            {buildingStats.map((st) => (
              <div
                key={st.building.id}
                className="rounded-2xl bg-slate-50 dark:bg-surface-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-black">{st.building.name}</span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    مخلص: {st.paidCnt}/{st.occupiedCount} • الوحدات: {st.totalUnits}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">المحصل</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">{formatMoney(st.collected, cur)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">المتبقي</span>
                    <strong className="text-rose-500">{formatMoney(st.remaining, cur)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">الصافي (بعد المصروف)</span>
                    <strong className="text-slate-900 dark:text-white">{formatMoney(st.net, cur)}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unpaid & Arrears Alert List */}
      <div className="print-sheet rounded-3xl bg-white dark:bg-surface-900 border border-rose-500/30 p-4 space-y-2.5">
        <h3 className="text-sm font-black text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />
          <span>تنبيهات المتأخرين وغير المخلصين ({unpaidItems.length})</span>
        </h3>
        {unpaidItems.length === 0 ? (
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 py-2">
            ممتاز! جميع المستأجرين مخلصين إيجاراتهم بدون متأخرات ✓
          </p>
        ) : (
          <div className="space-y-2">
            {unpaidItems.map((item) => {
              const unitLabel = item.building
                ? `${item.building.name} - ${item.unit.unit_number}`
                : item.unit.unit_number;
              const dueAmt = item.totalArrears > 0 ? item.totalArrears : item.remainingForMonth;
              return (
                <div
                  key={item.unit.id}
                  className="rounded-2xl bg-rose-500/5 border border-rose-500/20 p-3 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => item.tenant && setActiveTenantDrawerId(item.tenant.id)}
                    className="text-right min-w-0 flex-1"
                  >
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {item.tenant?.full_name} ({item.unit.unit_number})
                    </p>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">
                      المتبقي الكلي: {formatMoney(dueAmt, cur)}
                      {item.unpaidMonthsCount > 1 ? ` (${item.unpaidMonthsCount} أشهر)` : ''}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      آخر دفعة: {item.lastPaymentDate ? formatDateArabic(item.lastPaymentDate) : 'لا توجد دفعات'}
                    </p>
                  </button>

                  <div className="no-print flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuickCollectItem(item)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black"
                    >
                      قبض
                    </button>
                    {item.tenant?.phone && (
                      <button
                        type="button"
                        onClick={() => {
                          const msg = dataset.settings.whatsapp_reminder_template
                            .replace(/\{name\}/g, item.tenant!.full_name)
                            .replace(/\{unit\}/g, unitLabel)
                            .replace(/\{month\}/g, formatMonthArabic(selectedMonth))
                            .replace(/\{amount\}/g, String(dueAmt))
                            .replace(/\{currency\}/g, cur);
                          const url = buildWhatsAppUrl(item.tenant!.phone, msg);
                          if (url) window.open(url, '_blank', 'noopener,noreferrer');
                        }}
                        className="p-2 rounded-xl bg-[#25D366]/20 text-[#16a34a] dark:text-[#25D366]"
                        title="تذكير واتساب"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Expiring Leases Alert */}
      {expiringItems.length > 0 && (
        <div className="print-sheet rounded-3xl bg-white dark:bg-surface-900 border border-amber-500/30 p-4 space-y-2.5">
          <h3 className="text-sm font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span>عقود يقترب موعد خروجها ({expiringItems.length})</span>
          </h3>
          <div className="space-y-2">
            {expiringItems.map((item) => (
              <button
                key={item.unit.id}
                type="button"
                onClick={() => item.tenant && setActiveTenantDrawerId(item.tenant.id)}
                className="w-full text-right rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-black">
                    {item.tenant?.full_name} • {item.unit.unit_number}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    تاريخ الخروج: {formatDateArabic(item.tenant?.check_out_date)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-black">
                  {(item.daysUntilCheckout ?? 0) < 0
                    ? `منتهي منذ ${Math.abs(item.daysUntilCheckout ?? 0)} يوم`
                    : `متبقي ${item.daysUntilCheckout} يوم`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
