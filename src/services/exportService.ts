import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { toPng } from 'html-to-image';
import * as XLSX from 'xlsx';
import type {
  BuildingTreasurySummary,
  CashboxExpenseRecord,
  ReceiptVoucherRecord,
  UnitBoardItem,
} from '../types';
import {
  expenseCategoryLabel,
  formatMonthArabic,
  paymentMethodLabel,
  unitTypeLabel,
  voucherTypeLabel,
} from '../utils/format';

export async function exportRentBoardToExcel(
  board: UnitBoardItem[],
  vouchers: ReceiptVoucherRecord[],
  expenses: CashboxExpenseRecord[],
  selectedMonth: string,
  officeName: string,
  treasuries: BuildingTreasurySummary[] = []
): Promise<void> {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Monthly Rent Status Board
  const statusRows = board.map((item) => ({
    'العمارة / العقار': item.building?.name || 'عام',
    'الوحدة': item.unit.unit_number,
    'النوع': unitTypeLabel(item.unit.unit_type),
    'المستأجر': item.tenant?.full_name || 'شاغر',
    'الهاتف': item.tenant?.phone || '—',
    'تاريخ الدخول': item.tenant?.check_in_date || '—',
    'تاريخ الخروج': item.tenant?.check_out_date || 'مفتوح',
    'الإيجار الشهري': item.expectedRent,
    'المدفوع للشهر': item.paidForMonth,
    'المتبقي للشهر': item.remainingForMonth,
    'حالة الشهر':
      item.status === 'paid'
        ? 'مخلص (أخضر)'
        : item.status === 'partial'
          ? 'مدفوع جزئياً'
          : item.status === 'unpaid'
            ? 'غير مخلص (أحمر)'
            : 'شاغر',
    'تاريخ آخر دفعة': item.lastPaymentDate || 'لا توجد دفعات',
    'إجمالي المتأخرات': item.totalArrears,
  }));
  const wsBoard = XLSX.utils.json_to_sheet(statusRows);
  XLSX.utils.book_append_sheet(wb, wsBoard, 'حالة الإيجارات');

  // Sheet 2: Cashbox Receipt Vouchers
  const monthVouchers = vouchers
    .filter((v) => !v.deleted_at)
    .sort((a, b) => b.voucher_number - a.voucher_number)
    .map((v) => ({
      'رقم السند': v.voucher_number,
      'تاريخ القبض': v.payment_date,
      'المستأجر / الدافع': v.payer_name,
      'الوحدة': v.unit_label || '—',
      'النوع': voucherTypeLabel(v.voucher_type),
      'عن شهر': formatMonthArabic(v.rent_month),
      'المبلغ': v.amount,
      'طريقة الدفع': paymentMethodLabel(v.payment_method),
      'المستلم': v.received_by || '—',
      'ملاحظات': v.notes || '',
    }));
  const wsVouchers = XLSX.utils.json_to_sheet(monthVouchers);
  XLSX.utils.book_append_sheet(wb, wsVouchers, 'سندات قبض الصندوق');

  // Sheet 3: Cashbox Expenses
  const expRows = expenses
    .filter((e) => !e.deleted_at)
    .sort((a, b) => b.expense_date.localeCompare(a.expense_date))
    .map((e) => ({
      'رقم سند الصرف': e.voucher_number,
      'التاريخ': e.expense_date,
      'التصنيف': expenseCategoryLabel(e.category),
      'البيان': e.description,
      'المبلغ': e.amount,
      'طريقة الدفع': paymentMethodLabel(e.payment_method),
      'المستفيد': e.paid_to || '—',
      'ملاحظات': e.notes || '',
    }));
  const wsExpenses = XLSX.utils.json_to_sheet(expRows);
  XLSX.utils.book_append_sheet(wb, wsExpenses, 'المصروفات والتسليمات');

  // Sheet 4: Independent Building Treasuries
  if (treasuries.length > 0) {
    const trRows = treasuries.map((t) => ({
      'خزينة العمارة': t.buildingName,
      'صاحب العمارة': t.ownerName || '—',
      'إجمالي الإيجارات المقبوضة': t.totalIn,
      'إجمالي المصروفات': t.totalExpenses,
      'ما تم تسليمه للمالك (تصفير)': t.totalOwnerPayouts,
      'الرصيد الحالي في الخزينة': t.currentBalance,
      'تاريخ آخر تصفير': t.lastSettlementDate || '—',
    }));
    const wsTreasuries = XLSX.utils.json_to_sheet(trRows);
    XLSX.utils.book_append_sheet(wb, wsTreasuries, 'خزائن العمارات');
  }

  const safeOffice = officeName.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_');
  const filename = `${safeOffice}_${selectedMonth}.xlsx`;

  if (Capacitor.isNativePlatform()) {
    try {
      const b64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }) as string;
      const res = await Filesystem.writeFile({
        path: filename,
        data: b64,
        directory: Directory.Cache,
      });
      await Share.share({
        title: `تقرير الإيجارات - ${formatMonthArabic(selectedMonth)}`,
        url: res.uri,
        dialogTitle: 'مشاركة تقرير Excel',
      });
      return;
    } catch {
      // fallback
    }
  }

  XLSX.writeFile(wb, filename);
}

export async function shareVoucherImage(
  element: HTMLElement,
  voucherNumber: number
): Promise<'shared' | 'downloaded'> {
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2.5,
    backgroundColor: '#ffffff',
  });
  const filename = `receipt-voucher-${voucherNumber}.png`;

  if (Capacitor.isNativePlatform()) {
    const base64Data = dataUrl.split(',')[1];
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: `سند قبض رقم #${voucherNumber}`,
      text: `سند قبض رسمي رقم #${voucherNumber}`,
      url: saved.uri,
      dialogTitle: 'مشاركة سند القبض',
    });
    return 'shared';
  }

  // Try Web Share API with file on mobile browsers
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `سند قبض #${voucherNumber}`,
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // User canceled or unsupported -> fallback to download
    }
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'downloaded';
}
