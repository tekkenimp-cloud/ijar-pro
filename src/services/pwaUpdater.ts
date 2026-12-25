import { Capacitor } from '@capacitor/core';

let swRegistration: ServiceWorkerRegistration | null = null;
let reloadScheduled = false;

export async function initPwaAutoUpdater(onUpdateReady: (applyUpdate: () => void) => void): Promise<void> {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const { registerSW } = await import('virtual:pwa-register');

    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        swRegistration = registration;

        const checkNow = () => {
          if (navigator.onLine) {
            registration.update().catch(() => {});
          }
        };

        setTimeout(checkNow, 2500);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkNow();
        });
        window.addEventListener('online', checkNow);
        window.setInterval(checkNow, 15 * 60 * 1000);
      },
      onNeedRefresh() {
        onUpdateReady(() => {
          void updateSW(true);
        });
      },
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadScheduled) return;
      reloadScheduled = true;
      window.location.reload();
    });
  } catch {
    // Dev mode or unsupported browser
  }
}

export async function checkPwaUpdateManually(): Promise<boolean> {
  if (Capacitor.isNativePlatform() || !swRegistration) return false;
  try {
    await swRegistration.update();
    return Boolean(swRegistration.waiting || swRegistration.installing);
  } catch {
    return false;
  }
}
