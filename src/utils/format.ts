import type { ExpenseCategory, PaymentMethod, UnitType, VoucherType } from '../types';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function formatMoney(amount: number, currency = 'د.ل'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} ${currency}`;
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function formatMonthArabic(monthISO: string): string {
  if (!monthISO || !/^\d{4}-\d{2}$/.test(monthISO)) return monthISO || '—';
  const [year, mStr] = monthISO.split('-');
  const idx = Number.parseInt(mStr, 10) - 1;
  const name = ARABIC_MONTHS[idx] || mStr;
  return `${name} ${year}`;
}

export function shiftMonth(monthISO: string, delta: number): string {
  const [yStr, mStr] = monthISO.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10) - 1;
  const d = new Date(y, m + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatDateArabic(dateISO: string | null | undefined): string {
  if (!dateISO) return '—';
  return dateISO.slice(0, 10);
}

export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${date} ${time}`;
}

export function unitTypeLabel(t: UnitType): string {
  switch (t) {
    case 'apartment':
      return 'شقة';
    case 'shop':
      return 'محل تجاري';
    case 'office':
      return 'مكتب';
    case 'villa':
      return 'فيلا / منزل';
    case 'warehouse':
      return 'مخزن';
  }
}

export function voucherTypeLabel(t: VoucherType): string {
  switch (t) {
    case 'rent':
      return 'إيجار شهري';
    case 'deposit':
      return 'تأمين / ضمان';
    case 'utilities':
      return 'كهرباء / مياه / خدمات';
    case 'other':
      return 'إيراد آخر';
  }
}

export function paymentMethodLabel(m: PaymentMethod): string {
  switch (m) {
    case 'cash':
      return 'نقداً (الصندوق)';
    case 'bank_transfer':
      return 'تحويل مصرفي';
    case 'card':
      return 'بطاقة مصرفية';
    case 'check':
      return 'صك مصرفي';
  }
}

export function expenseCategoryLabel(c: ExpenseCategory): string {
  switch (c) {
    case 'maintenance':
      return 'صيانة وإصلاحات';
    case 'electricity':
      return 'كهرباء العمارة';
    case 'water':
      return 'مياه وصرف';
    case 'cleaning':
      return 'نظافة';
    case 'guard':
      return 'حراسة وإدارة';
    case 'deposit_refund':
      return 'رد تأمين لمستأجر';
    case 'owner_payout':
      return 'تسليم لأصحاب العمارة (تصفير خزينة)';
    case 'other':
      return 'مصروف آخر';
  }
}

/**
 * Normalizes Libyan and international phone numbers for WhatsApp links (e.g., 0912345678 -> 218912345678)
 */
export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('09') && digits.length === 10) return `218${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 9) return `218${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Arabic Tafqeet (number to words) for official Cashbox Receipt Vouchers (سندات قبض الصندوق)
 */
const ONES = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];

const HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];

function convertUnder1000(n: number): string {
  const num = Math.floor(n);
  if (num === 0) return '';
  const parts: string[] = [];
  const h = Math.floor(num / 100);
  const rem = num % 100;
  if (h > 0) parts.push(HUNDREDS[h]);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const o = rem % 10;
      const t = Math.floor(rem / 10);
      if (o > 0) {
        parts.push(`${ONES[o]} و${TENS[t]}`);
      } else {
        parts.push(TENS[t]);
      }
    }
  }
  return parts.join(' و');
}

export function amountToArabicWords(amount: number, currency = 'د.ل'): string {
  const safe = Math.max(0, Math.round(amount * 100) / 100);
  const intPart = Math.floor(safe);
  const fracPart = Math.round((safe - intPart) * 100);

  const currencyFull = currency === 'د.ل' ? 'دينار ليبي' : currency;

  if (intPart === 0 && fracPart === 0) {
    return `صفر ${currencyFull} فقط لا غير`;
  }

  const parts: string[] = [];
  const millions = Math.floor(intPart / 1_000_000);
  const thousands = Math.floor((intPart % 1_000_000) / 1_000);
  const rest = intPart % 1_000;

  if (millions > 0) {
    if (millions === 1) parts.push('مليون');
    else if (millions === 2) parts.push('مليونان');
    else if (millions <= 10) parts.push(`${convertUnder1000(millions)} ملايين`);
    else parts.push(`${convertUnder1000(millions)} مليون`);
  }

  if (thousands > 0) {
    if (thousands === 1) parts.push('ألف');
    else if (thousands === 2) parts.push('ألفان');
    else if (thousands <= 10) parts.push(`${convertUnder1000(thousands)} آلاف`);
    else parts.push(`${convertUnder1000(thousands)} ألف`);
  }

  if (rest > 0) {
    parts.push(convertUnder1000(rest));
  }

  const mainText = parts.length > 0 ? `${parts.join(' و')} ${currencyFull}` : '';
  if (fracPart > 0) {
    const dirhamText = `${convertUnder1000(fracPart)} درهم`;
    return mainText ? `${mainText} و${dirhamText} فقط لا غير` : `${dirhamText} فقط لا غير`;
  }
  return `${mainText} فقط لا غير`;
}
