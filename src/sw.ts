/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { db, einstellungLesen, einstellungSchreiben } from './db';
import { benachrichtigungsText, faelligeAufgaben, sollErinnern, SYNC_TAG } from './faellig';
import { heute } from './schedule';

declare let self: ServiceWorkerGlobalScope;

// ---------- Offline-Cache + automatische Updates ----------
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
self.skipWaiting();
clientsClaim();

// ---------- Tägliche Erinnerung (Periodic Background Sync) ----------



async function erinnern(erzwingen = false): Promise<void> {
  const tag = heute();
  if (!erzwingen) {
    const an = await einstellungLesen('benachrichtigungen', false);
    const letzte = await einstellungLesen('letzteBenachrichtigung', '');
    if (!sollErinnern({ an, stunde: new Date().getHours(), tag, letzte })) return;
  }

  const vorlauf = await einstellungLesen('benachrichtigungVorlauf', 0);
  const liste = await faelligeAufgaben(db, vorlauf);
  if (liste.length === 0) {
    if (erzwingen) await self.registration.showNotification('HundeApp', { body: 'Alles erledigt – nichts fällig. 🐾', icon: 'icon-192.png', tag: SYNC_TAG });
    return;
  }
  const { titel, text } = benachrichtigungsText(liste);
  await self.registration.showNotification(titel, {
    body: text,
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: SYNC_TAG, // ersetzt die vorige statt zu stapeln
    data: { url: self.registration.scope },
  });
  if (!erzwingen) await einstellungSchreiben('letzteBenachrichtigung', tag);
}

interface PeriodicSyncEvent extends ExtendableEvent {
  tag: string;
}

self.addEventListener('periodicsync', (event) => {
  const e = event as PeriodicSyncEvent;
  if (e.tag === SYNC_TAG) e.waitUntil(erinnern());
});

// Aus der App heraus: sofort prüfen (Test-Knopf) oder beim Schließen der App
self.addEventListener('message', (event) => {
  if (event.data?.typ === 'erinnern') event.waitUntil(erinnern(!!event.data.erzwingen));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const offen = fenster.find((c) => c.url.startsWith(self.registration.scope));
      if (offen) return offen.focus();
      return self.clients.openWindow(self.registration.scope);
    })(),
  );
});
