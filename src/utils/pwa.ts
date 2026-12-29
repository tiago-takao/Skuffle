import { Capacitor } from '@capacitor/core';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_COUNT_KEY = 'skuffle_pwa_dismiss_count';
const DISMISS_UNTIL_KEY = 'skuffle_pwa_dismiss_until';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000; // 14 dias

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(available: boolean) => void>();

let waitingWorker: ServiceWorker | null = null;
const updateListeners = new Set<(hasUpdate: boolean) => void>();
let refreshingOnControllerChange = false;

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua);
  const isWebkit = /WebKit/i.test(ua);
  const isCriOS = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return isIos && isWebkit && !isCriOS;
}

export function shouldShowHomeInstallPrompt(): boolean {
  if (typeof window === 'undefined') return false;
  if (isStandaloneMode()) return false;
  try {
    const count = Number(window.localStorage.getItem(DISMISS_COUNT_KEY) || '0');
    if (count >= 2) return false;
    const until = Number(window.localStorage.getItem(DISMISS_UNTIL_KEY) || '0');
    if (until > Date.now()) return false;
    return true;
  } catch {
    return true;
  }
}

export function dismissHomeInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  try {
    const count = Number(window.localStorage.getItem(DISMISS_COUNT_KEY) || '0') + 1;
    window.localStorage.setItem(DISMISS_COUNT_KEY, String(count));
    if (count === 1) {
      window.localStorage.setItem(DISMISS_UNTIL_KEY, String(Date.now() + SNOOZE_MS));
    }
  } catch {
    // ignore storage errors
  }
}

export function hasNativeInstallPrompt(): boolean {
  return deferredInstallPrompt !== null;
}

export function subscribeInstallPrompt(cb: (available: boolean) => void): () => void {
  installListeners.add(cb);
  cb(deferredInstallPrompt !== null);
  return () => {
    installListeners.delete(cb);
  };
}

export async function triggerNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredInstallPrompt) return 'unavailable';
  await deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  for (const cb of installListeners) cb(false);
  return outcome;
}

export function subscribeSwUpdate(cb: (hasUpdate: boolean) => void): () => void {
  updateListeners.add(cb);
  cb(waitingWorker !== null);
  return () => {
    updateListeners.delete(cb);
  };
}

export function applySwUpdate(): void {
  if (!waitingWorker) return;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function initPwa(): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    for (const cb of installListeners) cb(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    for (const cb of installListeners) cb(false);
  });

  if (
    Capacitor.isNativePlatform() ||
    !('serviceWorker' in navigator) ||
    import.meta.env.DEV
  ) {
    return;
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshingOnControllerChange) return;
    refreshingOnControllerChange = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => {
      if (reg.waiting) {
        waitingWorker = reg.waiting;
        for (const cb of updateListeners) cb(true);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            waitingWorker = installing;
            for (const cb of updateListeners) cb(true);
          }
        });
      });

      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update().catch(() => {});
        }
      });
    })
    .catch(() => {});
}
