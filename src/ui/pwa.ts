import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { toast } from './toast';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
let offlineReady = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
    toast('App installed');
  });
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      toast('A new version is ready', { kind: 'info', ms: 0, action: { label: 'Reload', run: () => void update(true) } });
    },
    onOfflineReady() {
      offlineReady = true;
      emit();
      toast('Ready to use offline', { kind: 'info' });
    },
  });
  if (navigator.serviceWorker?.controller) offlineReady = true;
}

export async function promptInstall() {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  emit();
  return outcome === 'accepted';
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** canInstall: the browser offered an install prompt. installed: running as an installed app. */
export function usePwa() {
  const canInstall = useSyncExternalStore(subscribe, () => deferred !== null);
  const ready = useSyncExternalStore(subscribe, () => offlineReady);
  return { canInstall, installed: isStandalone(), offlineReady: ready, promptInstall };
}
