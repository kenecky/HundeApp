import Dexie, { type EntityTable } from 'dexie';
import type { Aufgabe, Erledigt, Hund, SyncFelder } from './types';

export class HundeDB extends Dexie {
  hunde!: EntityTable<Hund, 'id'>;
  aufgaben!: EntityTable<Aufgabe, 'id'>;
  erledigt!: EntityTable<Erledigt, 'id'>;
  einstellungen!: EntityTable<{ key: string; wert: unknown }, 'key'>;

  constructor(name = 'hundeapp') {
    super(name);
    this.version(1).stores({
      hunde: 'id, reihenfolge, geaendertAm',
      aufgaben: 'id, hundId, kategorie, geaendertAm',
      erledigt: 'id, aufgabeId, hundId, datum, geaendertAm',
    });
    // v2: Geräte-Einstellungen (nicht im Backup, nicht synchronisiert)
    this.version(2).stores({ einstellungen: 'key' });
  }
}

export const db = new HundeDB();

const jetzt = () => new Date().toISOString();

/** UUID v4 – crypto.randomUUID gibt es nur unter HTTPS/localhost, daher mit Ersatz. */
export function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function neu<T extends object>(daten: T): T & SyncFelder {
  const t = jetzt();
  return { id: uuid(), erstelltAm: t, geaendertAm: t, geloescht: false, ...daten };
}

export function geaendert<T extends object>(daten: T): T & { geaendertAm: string } {
  return { ...daten, geaendertAm: jetzt() };
}

/** Beim allerersten Start Luke und Lando anlegen. */
export async function ersterStart(d: HundeDB = db): Promise<void> {
  await d.transaction('rw', d.hunde, async () => {
    if ((await d.hunde.count()) > 0) return;
    await d.hunde.bulkAdd([
      neu({ name: 'Luke', farbe: '#2f6db5', reihenfolge: 0, kastriert: false }),
      neu({ name: 'Lando', farbe: '#c8702a', reihenfolge: 1, kastriert: false }),
    ]);
  });
}

// ---------- Einstellungen (pro Gerät, auch vom Service Worker lesbar) ----------

export async function einstellungLesen<T>(key: string, standard: T, d: HundeDB = db): Promise<T> {
  return ((await d.einstellungen.get(key))?.wert as T) ?? standard;
}

export async function einstellungSchreiben(key: string, wert: unknown, d: HundeDB = db): Promise<void> {
  await d.einstellungen.put({ key, wert });
}

// ---------- Aktionen ----------

export async function erledigen(
  aufgabe: Aufgabe,
  daten: Partial<Pick<Erledigt, 'datum' | 'produkt' | 'charge' | 'dosis' | 'notiz'>> & { datum: string },
): Promise<string> {
  const e = neu<Omit<Erledigt, keyof SyncFelder>>({
    aufgabeId: aufgabe.id,
    hundId: aufgabe.hundId,
    produkt: aufgabe.produkt,
    ...daten,
  });
  await db.erledigt.add(e);
  return e.id;
}

export async function erledigungLoeschen(id: string): Promise<void> {
  const e = await db.erledigt.get(id);
  if (e) await db.erledigt.put(geaendert({ ...e, geloescht: true }));
}

export async function aufgabeSpeichern(a: Aufgabe): Promise<void> {
  await db.aufgaben.put(geaendert(a));
}

export async function aufgabeLoeschen(id: string): Promise<void> {
  await db.transaction('rw', db.aufgaben, db.erledigt, async () => {
    const a = await db.aufgaben.get(id);
    if (a) await db.aufgaben.put(geaendert({ ...a, geloescht: true }));
    const es = await db.erledigt.where('aufgabeId').equals(id).toArray();
    await db.erledigt.bulkPut(es.map((e) => geaendert({ ...e, geloescht: true })));
  });
}

export async function hundSpeichern(h: Hund): Promise<void> {
  await db.hunde.put(geaendert(h));
}

// ---------- Backup ----------

export interface Backup {
  app: 'hundeapp';
  version: 1;
  exportiertAm: string;
  hunde: Hund[];
  aufgaben: Aufgabe[];
  erledigt: Erledigt[];
}

export async function backupErstellen(d: HundeDB = db): Promise<Backup> {
  return {
    app: 'hundeapp',
    version: 1,
    exportiertAm: jetzt(),
    hunde: await d.hunde.toArray(),
    aufgaben: await d.aufgaben.toArray(),
    erledigt: await d.erledigt.toArray(),
  };
}

/**
 * Backup einspielen. Datensätze werden per ID zusammengeführt:
 * die jeweils neuere Version (geaendertAm) gewinnt.
 */
export async function backupEinspielen(b: unknown, d: HundeDB = db): Promise<{ neu: number; aktualisiert: number }> {
  const backup = b as Backup;
  if (!backup || backup.app !== 'hundeapp' || !Array.isArray(backup.hunde)) {
    throw new Error('Das ist keine gültige HundeApp-Sicherung.');
  }
  let neuAnz = 0;
  let aktAnz = 0;
  await d.transaction('rw', d.hunde, d.aufgaben, d.erledigt, async () => {
    const merge = async <T extends SyncFelder>(table: EntityTable<T, 'id'>, rows: T[]) => {
      for (const row of rows ?? []) {
        const vorhanden = await table.get(row.id as never);
        if (!vorhanden) {
          await table.add(row);
          neuAnz++;
        } else if (row.geaendertAm > vorhanden.geaendertAm) {
          await table.put(row);
          aktAnz++;
        }
      }
    };
    await merge(d.hunde, backup.hunde);
    await merge(d.aufgaben, backup.aufgaben);
    await merge(d.erledigt, backup.erledigt);
  });
  return { neu: neuAnz, aktualisiert: aktAnz };
}
