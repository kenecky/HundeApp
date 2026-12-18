import { einstellungLesen, einstellungSchreiben } from './db';
import { SYNC_TAG } from './faellig';

interface PeriodicSyncManager {
  register(tag: string, opt: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
  getTags(): Promise<string[]>;
}

export interface BenachrichtigungsStatus {
  unterstuetzt: boolean; // Notification API vorhanden (nur HTTPS)
  erlaubnis: NotificationPermission | 'nicht verfügbar';
  aktiv: boolean; // in der App eingeschaltet
  hintergrund: 'aktiv' | 'nicht unterstützt' | 'nicht erlaubt' | 'aus';
  installiert: boolean;
  vorlauf: number;
}

async function registrierung(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) return undefined;
  return navigator.serviceWorker.ready;
}

function periodicSync(reg?: ServiceWorkerRegistration): PeriodicSyncManager | undefined {
  return (reg as unknown as { periodicSync?: PeriodicSyncManager })?.periodicSync;
}

export async function statusLesen(): Promise<BenachrichtigungsStatus> {
  const unterstuetzt = 'Notification' in window && 'serviceWorker' in navigator;
  const aktiv = await einstellungLesen('benachrichtigungen', false);
  const vorlauf = await einstellungLesen('benachrichtigungVorlauf', 0);
  const installiert = matchMedia('(display-mode: standalone)').matches;
  let hintergrund: BenachrichtigungsStatus['hintergrund'] = 'aus';
  if (unterstuetzt) {
    const reg = await Promise.race([registrierung(), new Promise<undefined>((r) => setTimeout(() => r(undefined), 3000))]);
    const ps = periodicSync(reg);
    if (!ps) hintergrund = 'nicht unterstützt';
    else {
      // getTags() schlägt fehl, solange Chrome Periodic Sync nicht erlaubt (z. B. App nicht installiert)
      const tags = await ps.getTags().catch(() => [] as string[]);
      if (tags.includes(SYNC_TAG)) hintergrund = 'aktiv';
      else if (aktiv) hintergrund = 'nicht erlaubt';
    }
  }
  return {
    unterstuetzt,
    erlaubnis: unterstuetzt ? Notification.permission : 'nicht verfügbar',
    aktiv,
    hintergrund,
    installiert,
    vorlauf,
  };
}

export async function einschalten(): Promise<string> {
  if (!('Notification' in window)) return 'Benachrichtigungen gehen nur über https://';
  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== 'granted') return 'Benachrichtigungen wurden nicht erlaubt (Android-Einstellungen → Apps → Chrome → Benachrichtigungen).';
  await einstellungSchreiben('benachrichtigungen', true);
  const ps = periodicSync(await registrierung());
  if (!ps) return 'Eingeschaltet. Hinweis: Dieser Browser unterstützt keine Prüfung im Hintergrund.';
  try {
    await ps.register(SYNC_TAG, { minInterval: 12 * 60 * 60 * 1000 });
    return 'Eingeschaltet – die App prüft ca. 1× täglich im Hintergrund.';
  } catch {
    return 'Eingeschaltet. Für die Prüfung im Hintergrund die App installieren (Menü ⋮ → App installieren).';
  }
}

export async function ausschalten(): Promise<void> {
  await einstellungSchreiben('benachrichtigungen', false);
  try {
    await periodicSync(await registrierung())?.unregister(SYNC_TAG);
  } catch {
    /* war nicht registriert */
  }
}

export async function vorlaufSetzen(tage: number): Promise<void> {
  await einstellungSchreiben('benachrichtigungVorlauf', tage);
}

/** Sofort eine Benachrichtigung mit dem aktuellen Stand anzeigen. */
export async function testen(): Promise<string> {
  if (!('Notification' in window)) return 'Benachrichtigungen gehen nur über https://';
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'Nicht erlaubt.';
  const reg = await registrierung();
  if (!reg?.active) return 'Service Worker noch nicht bereit – App einmal neu laden.';
  reg.active.postMessage({ typ: 'erinnern', erzwingen: true });
  return 'Test-Benachrichtigung gesendet';
}
