import React, { useRef, useState } from 'react';
import {
  Building2,
  Cloud,
  DatabaseBackup,
  Download,
  HardDrive,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { APP_VERSION } from '../config/version';
import { useApp } from '../context/AppContext';
import { getDisplayApiEndpoint } from '../services/apiConfig';
import {
  downloadOrShareBackupFile,
  parseBackupFile,
  type BackupFileEnvelope,
  type DailyBackupRecord,
} from '../services/deviceBackup';
import { hashPin } from '../services/pinService';
import { checkPwaUpdateManually } from '../services/pwaUpdater';
import { formatDateTimeShort } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const {
    dataset,
    saveSettings,
    syncState,
    lastSyncedAt,
    pendingCount,
    syncError,
    triggerSync,
    deviceBackups,
    createManualDeviceBackup,
    restoreDataset,
    checkAppUpdates,
    seedDemoData,
    resetAllBusinessData,
    showToast,
  } = useApp();

  const s = dataset.settings;
  const [officeName, setOfficeName] = useState(s.office_name);
  const [officeSubtitle, setOfficeSubtitle] = useState(s.office_subtitle);
  const [ownerName, setOwnerName] = useState(s.owner_name);
  const [phone, setPhone] = useState(s.phone);
  const [address, setAddress] = useState(s.address);
  const [currency, setCurrency] = useState(s.currency);
  const [dueDay, setDueDay] = useState(String(s.default_due_day || 1));
  const [receiptFooter, setReceiptFooter] = useState(s.receipt_footer);
  const [waTemplate, setWaTemplate] = useState(s.whatsapp_reminder_template);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(s.logo_data_url);

  // PIN management
  const [newPin, setNewPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  // Confirm modals
  const [restoreTarget, setRestoreTarget] = useState<DailyBackupRecord | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleSaveOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings({
      office_name: officeName.trim() || 'إيجار برو',
      office_subtitle: officeSubtitle.trim(),
      owner_name: ownerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      currency: currency.trim() || 'د.ل',
      default_due_day: Math.min(28, Math.max(1, Number.parseInt(dueDay, 10) || 1)),
      receipt_footer: receiptFooter.trim(),
      whatsapp_reminder_template: waTemplate.trim(),
      logo_data_url: logoDataUrl,
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setLogoDataUrl(canvas.toDataURL('image/png', 0.85));
        showToast('تم تجهيز الشعار — اضغط حفظ الإعدادات لاعتماده', 'info');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleEnablePin = async () => {
    if (newPin.trim().length < 4) {
      showToast('يجب أن يكون الرمز السري 4 أرقام على الأقل', 'warning');
      return;
    }
    setPinSaving(true);
    try {
      const hashed = await hashPin(newPin.trim());
      await saveSettings({ pin_enabled: true, pin_hash: hashed });
      setNewPin('');
    } finally {
      setPinSaving(false);
    }
  };

  const handleDisablePin = async () => {
    await saveSettings({ pin_enabled: false, pin_hash: null });
  };

  const handleExportCurrentJson = async () => {
    const envelope: BackupFileEnvelope = {
      app: 'ijar-pro',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      dataset,
    };
    await downloadOrShareBackupFile(envelope);
    showToast('تم تجهيز ملف النسخة الاحتياطية بنجاح');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupFile(text);
      await restoreDataset(parsed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل قراءة ملف النسخة الاحتياطية', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleCheckUpdates = async () => {
    await checkAppUpdates(true);
    const pwaFound = await checkPwaUpdateManually();
    if (pwaFound) {
      showToast('يتم الآن تحميل تحديث الواجهة تلقائياً...', 'info');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Cloud Sync Status (Cloudflare D1) */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black">التخزين المزدوج (الجهاز + Cloudflare D1)</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                يعمل أوفلاين 100% ويتزامن تلقائياً مع السحابة
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-surface-800/60 rounded-2xl p-3">
          <div>
            <span className="text-slate-500 block text-[11px]">حالة الاتصال</span>
            <strong className="text-emerald-600 dark:text-emerald-400">
              {syncState === 'synced'
                ? 'متزامن بالكامل ✓'
                : syncState === 'syncing'
                  ? 'جاري المزامنة...'
                  : syncState === 'offline'
                    ? 'وضع أوفلاين (محلي)'
                    : 'محفوظ محلياً'}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">آخر مزامنة</span>
            <strong>{formatDateTimeShort(lastSyncedAt)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">تعديلات بانتظار الرفع</span>
            <strong>{pendingCount}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">خادم السحابة</span>
            <strong className="truncate block text-[10px]" dir="ltr">
              {getDisplayApiEndpoint()}
            </strong>
          </div>
        </div>

        {syncError && <p className="text-[11px] font-bold text-amber-500">ملاحظة المزامنة: {syncError}</p>}

        <button
          type="button"
          onClick={() => void triggerSync(false)}
          className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
        >
          <RefreshCw className={`w-4 h-4 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
          <span>مزامنة فورية مع Cloudflare D1</span>
        </button>
      </section>

      {/* 2. Daily Client Device Backups */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
            <DatabaseBackup className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black">النسخ الاحتياطي اليومي على هاتف الزبون</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يُحفظ تلقائياً كل يوم (آخر 14 يوم على الهاتف + مجلد Documents للأندرويد)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void createManualDeviceBackup()}
            className="py-2.5 px-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-[11px] flex flex-col items-center justify-center gap-1"
          >
            <HardDrive className="w-4 h-4" />
            <span>حفظ نسخة اليوم</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportCurrentJson()}
            className="py-2.5 px-2 rounded-2xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700 font-bold text-[11px] flex flex-col items-center justify-center gap-1"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            <span>تصدير / مشاركة</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-2 rounded-2xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700 font-bold text-[11px] flex flex-col items-center justify-center gap-1"
          >
            <Upload className="w-4 h-4 text-amber-500" />
            <span>استعادة ملف</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportJsonFile(e)}
            className="hidden"
          />
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto">
          {deviceBackups.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-3">لم يتم حفظ نسخ يومية بعد</p>
          ) : (
            deviceBackups.map((bk) => (
              <div
                key={bk.date}
                className="rounded-2xl bg-slate-50 dark:bg-surface-800/60 border border-slate-200/70 dark:border-slate-700/60 p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-black">
                    نسخة {bk.date}{' '}
                    <span className="text-[10px] font-semibold text-slate-500">
                      ({(bk.sizeBytes / 1024).toFixed(1)} KB)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{bk.summary}</p>
                  {bk.nativeFilePath && (
                    <p className="text-[10px] text-emerald-500 truncate" dir="ltr">
                      {bk.nativeFilePath}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void downloadOrShareBackupFile(bk.payload, bk.date)}
                    className="p-2 rounded-xl bg-slate-200 dark:bg-surface-700 text-slate-700 dark:text-slate-200"
                    title="تنزيل أو مشاركة هذه النسخة"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestoreTarget(bk)}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-black flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>استعادة</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 3. Office & Receipt Branding */}
      <form
        onSubmit={handleSaveOffice}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
      >
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black">بيانات المكتب / العمارة وترويسة سندات القبض</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              تظهر هذه البيانات في أعلى التطبيق وفي جميع سندات القبض المطبوعة
            </p>
          </div>
        </div>

        {/* Logo Upload */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-surface-800/60 border border-slate-200/70 dark:border-slate-700/60">
          {logoDataUrl ? (
            <img src={logoDataUrl} alt="شعار المكتب" className="w-14 h-14 rounded-2xl object-cover bg-white" />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Building2 className="w-7 h-7" />
            </div>
          )}
          <div className="flex-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              تغيير الشعار
            </button>
            {logoDataUrl && (
              <button
                type="button"
                onClick={() => setLogoDataUrl(null)}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold"
              >
                إزالة
              </button>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold mb-1">اسم المكتب أو العمارة</label>
            <input
              type="text"
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الوصف المختصر</label>
            <input
              type="text"
              value={officeSubtitle}
              onChange={(e) => setOfficeSubtitle(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اسم المالك / أمين الصندوق</label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">رقم الهاتف</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">العنوان</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold mb-1">العملة</label>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">يوم الاستحقاق</label>
              <input
                type="number"
                min="1"
                max="28"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">تذييل سندات القبض</label>
          <input
            type="text"
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            قالب رسالة تذكير واتساب (المتغيرات: {'{name} {unit} {month} {amount} {currency}'})
          </label>
          <textarea
            rows={2}
            value={waTemplate}
            onChange={(e) => setWaTemplate(e.target.value)}
            className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>حفظ بيانات المكتب والإعدادات</span>
        </button>
      </form>

      {/* 4. PIN Lock Security */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black">قفل التطبيق برمز سري (PIN)</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الحالة: {s.pin_enabled ? 'مفعّل 🔒' : 'غير مفعّل'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
            placeholder="أدخل رمزاً من 4 إلى 6 أرقام"
            className="flex-1 rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-black"
          />
          <button
            type="button"
            disabled={pinSaving}
            onClick={() => void handleEnablePin()}
            className="px-4 rounded-2xl bg-emerald-600 text-white font-black text-xs shrink-0 flex items-center gap-1"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{s.pin_enabled ? 'تغيير' : 'تفعيل'}</span>
          </button>
          {s.pin_enabled && (
            <button
              type="button"
              onClick={() => void handleDisablePin()}
              className="px-3 rounded-2xl bg-rose-500/15 text-rose-500 font-bold text-xs shrink-0"
            >
              إلغاء
            </button>
          )}
        </div>
      </section>

      {/* 5. Version & Auto-Update Center */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black">تحديثات المنظومة (APK + PWA)</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الإصدار الحالي المثبت: <strong dir="ltr">v{APP_VERSION}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCheckUpdates()}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black"
          >
            فحص التحديثات
          </button>
        </div>
      </section>

      {/* 6. Demo Data & Reset */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
        <h2 className="text-sm font-black">أدوات البيانات</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setConfirmDemo(true)}
            className="py-2.5 px-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>تعبئة بيانات تجريبية</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="py-2.5 px-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>تصفير جميع البيانات</span>
          </button>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(restoreTarget)}
        title="استعادة نسخة احتياطية"
        message={
          restoreTarget
            ? `هل تريد استعادة نسخة تاريخ ${restoreTarget.date} (${restoreTarget.summary})؟ سيتم استبدال البيانات الحالية ومزامنتها مع السحابة.`
            : ''
        }
        confirmLabel="نعم، استعادة"
        danger={false}
        onConfirm={async () => {
          if (restoreTarget) await restoreDataset(restoreTarget.payload.dataset);
          setRestoreTarget(null);
        }}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmModal
        open={confirmDemo}
        title="تعبئة بيانات تجريبية"
        message="سيتم استبدال البيانات الحالية ببيانات تجريبية (عمارتين، 6 وحدات، مستأجرين، وسندات قبض) للمعاينة والتجربة."
        confirmLabel="نعم، تعبئة التجريبية"
        danger={false}
        onConfirm={async () => {
          await seedDemoData();
          setConfirmDemo(false);
        }}
        onCancel={() => setConfirmDemo(false)}
      />

      <ConfirmModal
        open={confirmReset}
        title="تصفير جميع البيانات"
        message="تحذير: سيتم مسح جميع العمارات والوحدات والمستأجرين وسندات القبض محلياً وعلى السحابة (تبقى النسخ الاحتياطية اليومية محفوظة على جهازك). هل أنت متأكد؟"
        confirmLabel="نعم، مسح الكل"
        onConfirm={async () => {
          await resetAllBusinessData();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
