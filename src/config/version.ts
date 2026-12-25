export const APP_VERSION = '1.1.0';

export const GITHUB_REPO_OWNER =
  (import.meta.env.VITE_GITHUB_OWNER as string | undefined)?.trim() || 'tekkenimp-cloud';
export const GITHUB_REPO_NAME =
  (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || 'ijar-pro';

export const DEFAULT_OFFICE_NAME = 'إيجار برو';
export const DEFAULT_OFFICE_SUBTITLE = 'منظومة إدارة الإيجارات وسندات القبض';
export const DEFAULT_CURRENCY = 'د.ل';
export const DEFAULT_RECEIPT_FOOTER = 'يُحفظ هذا السند كإثبات رسمي لاستلام المبلغ — شكراً لتعاونكم';
export const DEFAULT_WHATSAPP_TEMPLATE =
  'السلام عليكم أخ {name}، نذكركم بموعد سداد إيجار ({unit}) عن شهر {month} بقيمة {amount} {currency}. شاكرين حسن تعاونكم.';
