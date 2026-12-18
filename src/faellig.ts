import type { HundeDB } from './db';
import { aufgabenInfo, heute } from './schedule';
import type { Aufgabe, Erledigt, Hund } from './types';

export interface FaelligEintrag {
  aufgabe: Aufgabe;
  hund: Hund;
  faellig: string;
  tage: number;
}

/** Aufgaben, die überfällig sind oder innerhalb von `tageVoraus` Tagen fällig werden. */
export async function faelligeAufgaben(d: HundeDB, tageVoraus = 0, stichtag = heute()): Promise<FaelligEintrag[]> {
  const [hunde, aufgaben, erledigt] = await Promise.all([d.hunde.toArray(), d.aufgaben.toArray(), d.erledigt.toArray()]);
  const hundMap = new Map(hunde.filter((h) => !h.geloescht).map((h) => [h.id, h]));
  const proAufgabe = new Map<string, Erledigt[]>();
  for (const e of erledigt) if (!e.geloescht) proAufgabe.set(e.aufgabeId, [...(proAufgabe.get(e.aufgabeId) ?? []), e]);
  const res: FaelligEintrag[] = [];
  for (const a of aufgaben) {
    const hund = hundMap.get(a.hundId);
    if (a.geloescht || !hund) continue;
    const info = aufgabenInfo(a, proAufgabe.get(a.id) ?? [], stichtag);
    if (info.faellig && info.tage !== null && info.tage <= tageVoraus && info.status !== 'pausiert') {
      res.push({ aufgabe: a, hund, faellig: info.faellig, tage: info.tage });
    }
  }
  return res.sort((x, y) => x.faellig.localeCompare(y.faellig));
}

/** Text für die Benachrichtigung, gleiche Aufgaben beider Hunde zusammengefasst. */
export function benachrichtigungsText(liste: FaelligEintrag[]): { titel: string; text: string } {
  const gruppen = new Map<string, { titel: string; hunde: string[]; ueber: boolean }>();
  for (const e of liste) {
    const key = e.aufgabe.titel.toLowerCase();
    const g = gruppen.get(key) ?? { titel: e.aufgabe.titel, hunde: [], ueber: false };
    g.hunde.push(e.hund.name);
    g.ueber ||= e.tage < 0;
    gruppen.set(key, g);
  }
  const ueber = liste.filter((e) => e.tage < 0).length;
  const titel =
    liste.length === 1
      ? `${liste[0].aufgabe.titel} – ${liste[0].hund.name}`
      : `${liste.length} Aufgaben fällig${ueber ? ` (${ueber} überfällig)` : ''}`;
  const text = [...gruppen.values()].map((g) => `${g.ueber ? '⚠️ ' : ''}${g.titel} (${g.hunde.join(' & ')})`).join('\n');
  return { titel, text };
}


/** Tag für Periodic Background Sync und Benachrichtigungen. */
export const SYNC_TAG = 'hundeapp-erinnerung';

/** Darf jetzt eine (nicht erzwungene) Erinnerung kommen? Nicht nachts, höchstens 1× pro Tag. */
export function sollErinnern(o: { an: boolean; stunde: number; tag: string; letzte: string }): boolean {
  return o.an && o.stunde >= 7 && o.stunde < 21 && o.letzte !== o.tag;
}
