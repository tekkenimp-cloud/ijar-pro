import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  User,
  UserPlus,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RentPaymentStatus, UnitBoardItem } from '../types';
import {
  buildWhatsAppUrl,
  formatDateArabic,
  formatMoney,
  formatMonthArabic,
  getCurrentMonthISO,
  shiftMonth,
  unitTypeLabel,
} from '../utils/format';

interface DashboardPageProps {
  onAssignTenantToUnit: (unitId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onAssignTenantToUnit }) => {
  const {
    dataset,
    board,
    summary,
    selectedMonth,
    setSelectedMonth,
    setQuickCollectItem,
    setActiveTenantDrawerId,
    setActiveVoucherPreview,
    setActiveTab,
    seedDemoData,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'all' | RentPaymentStatus>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const cur = dataset.settings.currency;
  const activeBuildings = useMemo(
    () => dataset.buildings.filter((b) => !b.deleted_at),
    [dataset.buildings]
  );

  const filteredBoard = useMemo(() => {
    const q = search.trim().toLowerCase();
    return board
      .filter((item) => {
        if (buildingFilter !== 'all' && item.unit.building_id !== buildingFilter) return false;
        if (statusFilter !== 'all') {
          if (statusFilter === 'unpaid') {
            if (item.status !== 'unpaid' && item.status !== 'partial') return false;
          } else if (item.status !== statusFilter) {
            return false;
          }
        }
        if (q) {
          const hay = [
            item.unit.unit_number,
            item.building?.name || '',
            item.tenant?.full_name || '',
            item.tenant?.phone || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Unpaid first, then partial, then paid, then vacant
        const order: Record<RentPaymentStatus, number> = { unpaid: 0, partial: 1, paid: 2, vacant: 3 };
        return order[a.status] - order[b.status];
      });
  }, [board, buildingFilter, statusFilter, search]);

  const sendWhatsAppReminder = (item: UnitBoardItem) => {
    if (!item.tenant?.phone) return;
    const unitLabel = item.building ? `${item.building.name} - ${item.unit.unit_number}` : item.unit.unit_number;
    const amountDue = item.remainingForMonth > 0 ? item.remainingForMonth : item.expectedRent;
    const msg = dataset.settings.whatsapp_reminder_template
      .replace(/\{name\}/g, item.tenant.full_name)
      .replace(/\{unit\}/g, unitLabel)
      .replace(/\{month\}/g, formatMonthArabic(selectedMonth))
      .replace(/\{amount\}/g, String(amountDue))
      .replace(/\{currency\}/g, cur);
    const url = buildWhatsAppUrl(item.tenant.phone, msg);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openLatestVoucher = (item: UnitBoardItem) => {
    if (!item.tenant) return;
    const voucher = dataset.receipt_vouchers
      .filter((v) => !v.deleted_at && v.tenant_id === item.tenant!.id && v.rent_month === selectedMonth)
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0];
    if (voucher) {
      setActiveVoucherPreview(voucher);
    } else {
      setActiveTenantDrawerId(item.tenant.id);
    }
  };

  const isCurrentMonth = selectedMonth === getCurrentMonthISO();

  return (
    <div className="space-y-3.5">
      {/* Month Navigator */}
      <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2 shadow-sm">
        <button
          type="button"
          onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
          className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 flex items-center justify-center active:scale-95 transition-all"
          aria-label="الشهر السابق"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <div className="text-center flex-1">
          <div className="flex items-center justify-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-500" />
            <span className="text-base font-black text-slate-900 dark:text-white">
              {formatMonthArabic(selectedMonth)}
            </span>
          </div>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(getCurrentMonthISO())}
              className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 underline mt-0.5"
            >
              العودة للشهر الحالي
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
          className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 flex items-center justify-center active:scale-95 transition-all"
          aria-label="الشهر التالي"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>

      {/* Hero KPI Summary Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-surface-900 to-emerald-950 text-white p-4 shadow-xl border border-slate-800">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <p className="text-xs text-slate-300 font-semibold">المحصل من إيجارات {formatMonthArabic(selectedMonth)}</p>
            <p className="text-2xl font-black text-emerald-400 mt-0.5">
              {formatMoney(summary.collectedRentTotal, cur)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              من أصل {formatMoney(summary.expectedRentTotal, cur)} • المتبقي:{' '}
              <span className="text-rose-400 font-bold">{formatMoney(summary.remainingRentTotal, cur)}</span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 px-3 py-2 text-center shrink-0">
            <p className="text-[10px] text-slate-300 font-bold">نسبة التحصيل</p>
            <p className="text-lg font-black text-emerald-300">{summary.collectionRate}%</p>
          </div>
        </div>

        {/* Collection Progress Bar */}
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden mb-3.5">
          <div
            className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-500 transition-all duration-500"
            style={{ width: `${Math.min(100, summary.collectionRate)}%` }}
          />
        </div>

        {/* 4 Status Counters (Clickable Filters!) */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'paid' ? 'all' : 'paid')}
            className={`rounded-2xl p-2 text-center border transition-all ${
              statusFilter === 'paid'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 scale-[1.02]'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            <p className="text-lg font-black leading-none">{summary.paidCount}</p>
            <p className="text-[10px] font-bold mt-1">مخلص ✓</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'unpaid' ? 'all' : 'unpaid')}
            className={`rounded-2xl p-2 text-center border transition-all ${
              statusFilter === 'unpaid'
                ? 'bg-rose-500 text-white border-rose-400 scale-[1.02]'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            <p className="text-lg font-black leading-none">{summary.unpaidCount + summary.partialCount}</p>
            <p className="text-[10px] font-bold mt-1">غير مخلص ✕</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'vacant' ? 'all' : 'vacant')}
            className={`rounded-2xl p-2 text-center border transition-all ${
              statusFilter === 'vacant'
                ? 'bg-slate-200 text-slate-950 border-white scale-[1.02]'
                : 'bg-white/10 border-white/15 text-slate-200'
            }`}
          >
            <p className="text-lg font-black leading-none">{summary.vacantUnits}</p>
            <p className="text-[10px] font-bold mt-1">شاغر</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vouchers')}
            className="rounded-2xl p-2 text-center border bg-amber-500/15 border-amber-500/30 text-amber-300"
          >
            <div className="flex items-center justify-center gap-0.5">
              <Wallet className="w-3.5 h-3.5" />
            </div>
            <p className="text-[11px] font-black mt-0.5 truncate" title={formatMoney(summary.totalCashboxBalance, cur)}>
              {Math.round(summary.totalCashboxBalance).toLocaleString('en-US')}
            </p>
            <p className="text-[9px] font-bold opacity-90">رصيد الصندوق</p>
          </button>
        </div>
      </div>

      {/* Smart Alerts Strip */}
      {(summary.expiringSoonCount > 0 || summary.totalArrearsAllTenants > summary.remainingRentTotal) && (
        <div className="flex flex-wrap gap-2">
          {summary.expiringSoonCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="flex-1 min-w-[160px] rounded-2xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 flex items-center gap-2 text-right"
            >
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="text-xs">
                <span className="font-black text-amber-600 dark:text-amber-400">
                  {summary.expiringSoonCount} عقود يقترب خروجها
                </span>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">خلال 30 يوم قادمة</p>
              </div>
            </button>
          )}
          {summary.totalArrearsAllTenants > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="flex-1 min-w-[160px] rounded-2xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 flex items-center gap-2 text-right"
            >
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <div className="text-xs">
                <span className="font-black text-rose-600 dark:text-rose-400">
                  متأخرات: {formatMoney(summary.totalArrearsAllTenants, cur)}
                </span>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">شاملة الشهور السابقة</p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Search & Building Filters */}
      {board.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم المستأجر، رقم الشقة، المحل، أو الهاتف..."
              className="w-full rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 pr-10 pl-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: `الكل (${board.length})` },
                { id: 'unpaid', label: `غير مخلص (${summary.unpaidCount + summary.partialCount})` },
                { id: 'paid', label: `مخلص (${summary.paidCount})` },
                { id: 'vacant', label: `شاغر (${summary.vacantUnits})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition-all ${
                  statusFilter === f.id
                    ? f.id === 'paid'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : f.id === 'unpaid'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                    : 'bg-white dark:bg-surface-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}

            {activeBuildings.length > 1 && (
              <>
                <span className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />
                <button
                  type="button"
                  onClick={() => setBuildingFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border ${
                    buildingFilter === 'all'
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                      : 'bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  كل العمارات
                </button>
                {activeBuildings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBuildingFilter(b.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border ${
                      buildingFilter === b.id
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                        : 'bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-800 text-slate-500'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Empty Welcome State */}
      {board.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">مرحباً بك في {dataset.settings.office_name}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
              ابدأ بإضافة العمارات والشقق أو المحلات والمستأجرين لتظهر لك لوحة المتابعة بالأخضر (مخلص) والأحمر (غير مخلص) وسندات قبض الصندوق.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={() => setActiveTab('units')}
              className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة أول عقار ووحدة</span>
            </button>
            <button
              type="button"
              onClick={() => void seedDemoData()}
              className="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>تعبئة بيانات تجريبية للمعاينة</span>
            </button>
          </div>
        </div>
      ) : filteredBoard.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
            لا توجد وحدات مطابقة للفلتر أو البحث الحالي
          </p>
        </div>
      ) : (
        /* Unit / Tenant Status Cards (GREEN = PAID, RED = UNPAID) */
        <div className="space-y-3">
          {filteredBoard.map((item) => {
            const isPaid = item.status === 'paid';
            const isPartial = item.status === 'partial';
            const isUnpaid = item.status === 'unpaid';
            const isVacant = item.status === 'vacant';

            const cardBorder = isPaid
              ? 'border-r-4 border-r-emerald-500 border-emerald-500/30 bg-white dark:bg-surface-900'
              : isUnpaid
                ? 'border-r-4 border-r-rose-500 border-rose-500/35 bg-white dark:bg-surface-900'
                : isPartial
                  ? 'border-r-4 border-r-amber-500 border-amber-500/35 bg-white dark:bg-surface-900'
                  : 'border-r-4 border-r-slate-400 border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900';

            return (
              <div key={item.unit.id} className={`rounded-3xl border p-4 shadow-sm transition-all ${cardBorder}`}>
                {/* Card Top Row: Unit + Status Badge */}
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black text-slate-900 dark:text-white">
                        {item.unit.unit_number}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-surface-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {unitTypeLabel(item.unit.unit_type)}
                      </span>
                      {item.building && (
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                          • {item.building.name}
                        </span>
                      )}
                    </div>

                    {item.tenant ? (
                      <button
                        type="button"
                        onClick={() => setActiveTenantDrawerId(item.tenant!.id)}
                        className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-emerald-500 transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{item.tenant.full_name}</span>
                      </button>
                    ) : (
                      <p className="mt-1 text-xs font-semibold text-slate-400">وحدة شاغرة — جاهزة للتأجير</p>
                    )}
                  </div>

                  {/* Bold Green / Red / Partial / Vacant Status Pill */}
                  <div className="shrink-0 text-left">
                    {isPaid && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-black shadow-sm shadow-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>مخلص</span>
                      </span>
                    )}
                    {isUnpaid && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black shadow-sm shadow-rose-600/30">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>غير مخلص</span>
                      </span>
                    )}
                    {isPartial && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-black">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>جزئي</span>
                      </span>
                    )}
                    {isVacant && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-200 dark:bg-surface-800 text-slate-600 dark:text-slate-300 text-xs font-bold">
                        <span>شاغر</span>
                      </span>
                    )}
                    <p className="text-xs font-black text-slate-700 dark:text-slate-200 mt-1">
                      {formatMoney(item.expectedRent, cur)}/شهر
                    </p>
                  </div>
                </div>

                {/* Tenant Dates & Last Payment Strip */}
                {item.tenant && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-surface-800/70 border border-slate-200/70 dark:border-slate-700/50 p-2.5 mb-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">تاريخ الدخول</span>
                      <strong className="text-slate-900 dark:text-white font-bold">
                        {formatDateArabic(item.tenant.check_in_date)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">تاريخ الخروج</span>
                      <strong
                        className={`font-bold ${
                          item.daysUntilCheckout !== null && item.daysUntilCheckout <= 30
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.tenant.check_out_date ? formatDateArabic(item.tenant.check_out_date) : 'عقد مفتوح'}
                        {item.daysUntilCheckout !== null && item.daysUntilCheckout >= 0 && item.daysUntilCheckout <= 30
                          ? ` (${item.daysUntilCheckout} يوم)`
                          : ''}
                      </strong>
                    </div>
                    <div className="col-span-2 sm:col-span-1 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-700/60">
                      <span className="text-slate-500 dark:text-slate-400 block">تاريخ آخر دفعة</span>
                      <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                        {item.lastPaymentDate
                          ? `${formatDateArabic(item.lastPaymentDate)} (${formatMoney(item.lastPaymentAmount || 0, cur)})`
                          : 'لا توجد دفعات بعد'}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Remaining / Arrears Warning */}
                {item.tenant && (item.remainingForMonth > 0 || item.totalArrears > 0) && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 text-xs">
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      متبقي لهذا الشهر: {formatMoney(item.remainingForMonth, cur)}
                    </span>
                    {item.totalArrears > item.remainingForMonth && (
                      <span className="font-black text-rose-700 dark:text-rose-300">
                        إجمالي المتأخرات ({item.unpaidMonthsCount} أشهر): {formatMoney(item.totalArrears, cur)}
                      </span>
                    )}
                  </div>
                )}

                {/* Card Actions */}
                {isVacant ? (
                  <button
                    type="button"
                    onClick={() => onAssignTenantToUnit(item.unit.id)}
                    className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>تسكين مستأجر جديد في هذه الوحدة</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    {!isPaid ? (
                      <button
                        type="button"
                        onClick={() => setQuickCollectItem(item)}
                        className="flex-1 min-w-[130px] py-2.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all"
                      >
                        <Banknote className="w-4 h-4" />
                        <span>قبض الإيجار</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLatestVoucher(item)}
                        className="flex-1 min-w-[130px] py-2.5 px-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                      >
                        <ReceiptText className="w-4 h-4" />
                        <span>سند القبض</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveTenantDrawerId(item.tenant!.id)}
                      className="py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors"
                    >
                      كشف المستأجر
                    </button>

                    {item.tenant?.phone && (
                      <>
                        <button
                          type="button"
                          onClick={() => sendWhatsAppReminder(item)}
                          className="w-10 h-10 rounded-2xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 text-[#16a34a] dark:text-[#25D366] flex items-center justify-center shrink-0"
                          title="إرسال تذكير واتساب"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <a
                          href={`tel:${item.tenant.phone}`}
                          className="w-10 h-10 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0"
                          title="اتصال هاتفي"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
