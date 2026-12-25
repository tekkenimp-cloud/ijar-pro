import { Capacitor } from '@capacitor/core';

const envBase = (import.meta.env.VITE_API_BASE as string | undefined)?.trim().replace(/\/+$/, '') || '';
const PROD_ORIGIN = 'https://ijar-pro.anwraldaly39.workers.dev';
const CUSTOM_URL_KEY = 'ijar_pro_api_base_override';

export function getSavedApiBaseOverride(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(CUSTOM_URL_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function saveApiBaseOverride(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    window.localStorage.removeItem(CUSTOM_URL_KEY);
  } else {
    window.localStorage.setItem(CUSTOM_URL_KEY, cleaned);
  }
}

export function resolveApiBase(): string {
  const override = getSavedApiBaseOverride();
  if (override) return override;
  if (envBase) return envBase;
  if (typeof window === 'undefined') return PROD_ORIGIN;
  if (Capacitor.isNativePlatform()) return PROD_ORIGIN;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.workers.dev') || host.endsWith('.pages.dev')) {
    return '';
  }
  return PROD_ORIGIN;
}

export function getDisplayApiEndpoint(): string {
  const base = resolveApiBase();
  if (base) return base;
  if (typeof window !== 'undefined') return window.location.origin;
  return PROD_ORIGIN;
}
