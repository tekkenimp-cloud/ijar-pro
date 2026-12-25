import React from 'react';
import {
  BarChart3,
  Building2,
  Cloud,
  CloudOff,
  Home,
  Lock,
  Moon,
  ReceiptText,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ActiveTab } from '../types';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'الإيجارات', icon: Home },
  { id: 'units', label: 'العقارات', icon: Building2 },
  { id: 'vouchers', label: 'الصندوق', icon: ReceiptText },
  { id: 'reports', label: 'التقارير', icon: BarChart3 },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    dataset,
    activeTab,
    setActiveTab,
    darkMode,
    toggleDarkMode,
    syncState,
    pendingCount,
    triggerSync,
    lockApp,
    pwaUpdateReady,
    applyPwaUpdate,
    summary,
  } = useApp();

  const alertBadgeCount = summary.unpaidCount + summary.partialCount;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-surface-950 text-slate-900 dark:text-slate-100">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-40 safe-top bg-white/90 dark:bg-surface-900/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-3xl mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {dataset.settings.logo_data_url ? (
              <img
                src={dataset.settings.logo_data_url}
                alt={dataset.settings.office_name}
                className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black text-base shadow-md shadow-emerald-500/20 shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm font-black truncate leading-tight text-slate-900 dark:text-white">
                {dataset.settings.office_name}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {dataset.settings.office_subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void triggerSync(false)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition-all active:scale-95 ${
                syncState === 'synced'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : syncState === 'syncing'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-600 dark:text-sky-400'
                    : syncState === 'offline'
                      ? 'bg-slate-200/70 dark:bg-surface-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
              }`}
              title="حالة المزامنة مع Cloudflare D1"
            >
              {syncState === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : syncState === 'offline' ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden xs:inline">
                {syncState === 'syncing'
                  ? 'مزامنة...'
                  : syncState === 'offline'
                    ? 'أوفلاين'
                    : syncState === 'error'
                      ? 'محلي'
                      : 'متزامن'}
              </span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-surface-700 transition-colors"
              aria-label="تبديل المظهر"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            {dataset.settings.pin_enabled && dataset.settings.pin_hash && (
              <button
                type="button"
                onClick={lockApp}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors"
                aria-label="قفل التطبيق"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Instant PWA Update Banner */}
        {pwaUpdateReady && (
          <div className="bg-emerald-600 text-white px-4 py-2 flex items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>يتوفر تحديث جديد جاهز للتطبيق!</span>
            </div>
            <button
              type="button"
              onClick={applyPwaUpdate}
              className="px-3 py-1 rounded-lg bg-white text-emerald-700 font-black text-xs active:scale-95"
            >
              تحديث الآن
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3.5 pt-3.5 pb-24">{children}</main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print fixed bottom-0 inset-x-0 z-40 safe-bottom bg-white/95 dark:bg-surface-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-8px_24px_rgba(0,0,0,0.08)]">
        <div className="max-w-3xl mx-auto grid grid-cols-5 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all active:scale-95 ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.id === 'dashboard' && alertBadgeCount > 0 && (
                    <span className="absolute -top-1.5 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                      {alertBadgeCount}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] ${active ? 'font-black' : 'font-semibold'}`}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
