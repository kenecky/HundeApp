import Dexie, { type EntityTable } from 'dexie';
import type { Aufgabe, Dokument, Erledigt, Gewicht, Hund, SyncFelder } from './types';

export class HundeDB extends Dexie {
  hunde!: EntityTable<Hund, 'id'>;
  aufgaben!: EntityTable<Aufgabe, 'id'>;
  erledigt!: EntityTable<Erledigt, 'id'>;
  einstellungen!: EntityTable<{ key: string; wert: unknown }, 'key'>;
  gewichte!: EntityTable<Gewicht, 'id'>;
  dokumente!: EntityTable<Dokument, 'id'>;

  constructor(name = 'hundeapp') {
    super(name);
    this.version(1).stores({
      hunde: 'id, reihenfolge, geaendertAm',
      aufgaben: 'id, hundId, kategorie, geaendertAm',
      erledigt: 'id, aufgabeId, hundId, datum, geaendertAm',
    });
    // v2: Geräte-Einstellungen (nicht im Backup, nicht synchronisiert)
    this.version(2).stores({ einstellungen: 'key' });
    // v3: Gewichtsverlauf + Dokumente. Bisherige Gewichte aus „Wiegen“-Einträgen übernehmen.
    this.version(3)
      .stores({
        gewichte: 'id, hundId, datum, erledigtId, geaendertAm',
        dokumente: 'id, hundId, aufgabeId, geaendertAm',
      })
      .upgrade(async (tx) => {
        const wiegen = await tx.table<Aufgabe>('aufgaben').where('kategorie').equals('gewicht').primaryKeys();
        if (wiegen.length === 0) return;
        const eintraege = await tx.table<Erledigt>('erledigt').where('aufgabeId').anyOf(wiegen).toArray();
        const gewichte = eintraege
          .map((e) => ({ e, kg: kgLesen(e.produkt) }))
          .filter((x) => x.kg !== null && !x.e.geloescht)
          .map(({ e, kg }) => neu({ hundId: e.hundId, datum: e.datum, kg: kg!, erledigtId: e.id }));
        await tx.table('gewichte').bulkAdd(gewichte);
      });
  }
}

/** „28,5“ / „28.5 kg“ → 28.5, sonst null. */
export function kgLesen(text?: string): number | null {
  if (!text) return null;
  const m = text.replace(',', '.').match(/\d+(\.\d+)?/);
  const kg = m ? Number(m[0]) : NaN;
  return kg > 0 && kg < 200 ? Math.round(kg * 100) / 100 : null;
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
  daten: Partial<Pick<Erledigt, 'datum' | 'produkt' | 'charge' | 'dosis' | 'notiz'>> & { datum: string; kg?: number },
  d: HundeDB = db,
): Promise<string> {
  const { kg, ...rest } = daten;
  const e = neu<Omit<Erledigt, keyof SyncFelder>>({
    aufgabeId: aufgabe.id,
    hundId: aufgabe.hundId,
    produkt: aufgabe.produkt,
    dosis: aufgabe.dosis,
    ...rest,
    ...(kg ? { produkt: `${String(kg).replace('.', ',')}` } : {}),
  });
  await d.transaction('rw', d.erledigt, d.gewichte, async () => {
    await d.erledigt.add(e);
    if (kg) await d.gewichte.add(neu({ hundId: aufgabe.hundId, datum: e.datum, kg, erledigtId: e.id }));
  });
  return e.id;
}

export async function erledigungLoeschen(id: string, d: HundeDB = db): Promise<void> {
  await d.transaction('rw', d.erledigt, d.gewichte, async () => {
    const e = await d.erledigt.get(id);
    if (e) await d.erledigt.put(geaendert({ ...e, geloescht: true }));
    const gs = await d.gewichte.where('erledigtId').equals(id).toArray();
    await d.gewichte.bulkPut(gs.map((g) => geaendert({ ...g, geloescht: true })));
  });
}

export async function gewichtHinzufuegen(hundId: string, datum: string, kg: number, d: HundeDB = db): Promise<void> {
  await d.gewichte.add(neu({ hundId, datum, kg }));
}

export async function gewichtLoeschen(g: Gewicht, d: HundeDB = db): Promise<void> {
  await d.transaction('rw', d.erledigt, d.gewichte, async () => {
    await d.gewichte.put(geaendert({ ...g, geloescht: true }));
    // zugehöriges „Wiegen“-Erledigt bleibt bestehen (Termin war ja erledigt), nur der Wert wird entfernt
    if (g.erledigtId) {
      const e = await d.erledigt.get(g.erledigtId);
      if (e) await d.erledigt.put(geaendert({ ...e, produkt: undefined }));
    }
  });
}

export async function dokumentSpeichern(doc: Dokument, d: HundeDB = db): Promise<void> {
  await d.dokumente.put(geaendert(doc));
}

export async function dokumentLoeschen(id: string, d: HundeDB = db): Promise<void> {
  const doc = await d.dokumente.get(id);
  // Inhalt sofort freigeben (Speicherplatz), Datensatz als gelöscht markieren (für Sync)
  if (doc) await d.dokumente.put(geaendert({ ...doc, daten: new ArrayBuffer(0), vorschau: undefined, groesse: 0, geloescht: true }));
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
  // Dokumente bleiben beim Hund erhalten, nur die Zuordnung zur Aufgabe entfällt
  const docs = await db.dokumente.where('aufgabeId').equals(id).toArray();
  await db.dokumente.bulkPut(docs.map((x) => geaendert({ ...x, aufgabeId: undefined })));
}

export async function hundSpeichern(h: Hund): Promise<void> {
  await db.hunde.put(geaendert(h));
}

// ---------- Backup ----------

type DokumentExport = Omit<Dokument, 'daten'> & { daten: string }; // Base64

export interface Backup {
  app: 'hundeapp';
  version: 1 | 2;
  exportiertAm: string;
  hunde: Hund[];
  aufgaben: Aufgabe[];
  erledigt: Erledigt[];
  gewichte?: Gewicht[]; // ab v2
  dokumente?: DokumentExport[]; // ab v2
}

export function zuBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function ausBase64(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function backupErstellen(d: HundeDB = db): Promise<Backup> {
  return {
    app: 'hundeapp',
    version: 2,
    exportiertAm: jetzt(),
    hunde: await d.hunde.toArray(),
    aufgaben: await d.aufgaben.toArray(),
    erledigt: await d.erledigt.toArray(),
    gewichte: await d.gewichte.toArray(),
    dokumente: (await d.dokumente.toArray()).map((x) => ({ ...x, daten: zuBase64(x.daten) })),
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
  await d.transaction('rw', [d.hunde, d.aufgaben, d.erledigt, d.gewichte, d.dokumente], async () => {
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
    await merge(d.gewichte, backup.gewichte ?? []);
    await merge(
      d.dokumente,
      (backup.dokumente ?? []).map((x) => ({ ...x, daten: ausBase64(x.daten) })),
    );
  });
  return { neu: neuAnz, aktualisiert: aktAnz };
}
