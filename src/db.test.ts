import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { backupEinspielen, backupErstellen, ersterStart, HundeDB } from './db';

describe('Datenbank', () => {
  it('legt beim ersten Start Luke und Lando genau einmal an', async () => {
    const d = new HundeDB('test-start');
    await ersterStart(d);
    await ersterStart(d);
    const namen = (await d.hunde.orderBy('reihenfolge').toArray()).map((h) => h.name);
    expect(namen).toEqual(['Luke', 'Lando']);
  });

  it('Backup: Export und Import führen per ID zusammen, neuere Version gewinnt', async () => {
    const a = new HundeDB('test-a');
    await ersterStart(a);
    const backup = await backupErstellen(a);

    const b = new HundeDB('test-b');
    expect(await backupEinspielen(backup, b)).toEqual({ neu: 2, aktualisiert: 0 });
    expect(await backupEinspielen(backup, b)).toEqual({ neu: 0, aktualisiert: 0 });

    const luke = backup.hunde.find((h) => h.name === 'Luke')!;
    const neuer = { ...backup, hunde: [{ ...luke, rasse: 'Labrador', geaendertAm: '2999-01-01T00:00:00.000Z' }] };
    expect(await backupEinspielen(neuer, b)).toEqual({ neu: 0, aktualisiert: 1 });
    expect((await b.hunde.get(luke.id))?.rasse).toBe('Labrador');
  });

  it('lehnt ungültige Dateien ab', async () => {
    await expect(backupEinspielen({ foo: 1 }, new HundeDB('test-c'))).rejects.toThrow();
  });
});

describe('uuid', () => {
  it('erzeugt gültige, eindeutige UUIDs auch ohne crypto.randomUUID', async () => {
    const { uuid } = await import('./db');
    const orig = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try {
      const a = uuid();
      expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(uuid()).not.toBe(a);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: orig, configurable: true });
    }
  });
});

describe('Version 3: Gewicht und Dokumente', async () => {
  const { erledigen, erledigungLoeschen, gewichtLoeschen, kgLesen, dokumentSpeichern, neu } = await import('./db');

  it('liest kg-Angaben', () => {
    expect(kgLesen('28,5')).toBe(28.5);
    expect(kgLesen('28.5 kg')).toBe(28.5);
    expect(kgLesen('ca. 30')).toBe(30);
    expect(kgLesen('')).toBeNull();
    expect(kgLesen('abc')).toBeNull();
  });

  it('Wiegen abhaken legt Gewicht an, Löschen entfernt es wieder', async () => {
    const d = new HundeDB('test-gewicht');
    const a = neu({ hundId: 'h', kategorie: 'gewicht', titel: 'Wiegen', rhythmus: { typ: 'intervall', wert: 1, einheit: 'monate' }, startdatum: '2026-12-01', vorlaufTage: 3, aktiv: true }) as never;
    const id = await erledigen(a, { datum: '2026-12-10', kg: 28.4 }, d);
    expect((await d.gewichte.toArray()).map((g) => [g.kg, g.erledigtId])).toEqual([[28.4, id]]);
    expect((await d.erledigt.get(id))?.produkt).toBe('28,4');
    await erledigungLoeschen(id, d);
    expect((await d.gewichte.toArray())[0].geloescht).toBe(true);

    const id2 = await erledigen(a, { datum: '2026-12-11', kg: 29 }, d);
    const g = (await d.gewichte.where('erledigtId').equals(id2).first())!;
    await gewichtLoeschen(g, d);
    expect((await d.erledigt.get(id2))?.geloescht).toBe(false);
    expect((await d.erledigt.get(id2))?.produkt).toBeUndefined();
  });

  it('Backup enthält Dokumente (Base64) und Gewichte', async () => {
    const a = new HundeDB('test-doc-a');
    await ersterStart(a);
    const hund = (await a.hunde.toArray())[0];
    const inhalt = new Uint8Array(70000).map((_, i) => i % 251);
    await dokumentSpeichern(neu({ hundId: hund.id, titel: 'Impfpass', typ: 'impfpass', datum: '2026-12-01', mime: 'image/jpeg', groesse: inhalt.length, daten: inhalt.buffer }) as never, a);
    await a.gewichte.add(neu({ hundId: hund.id, datum: '2026-12-01', kg: 30 }));
    const json = JSON.parse(JSON.stringify(await backupErstellen(a)));
    const b = new HundeDB('test-doc-b');
    expect((await backupEinspielen(json, b)).neu).toBe(4);
    const doc = (await b.dokumente.toArray())[0];
    expect(new Uint8Array(doc.daten)).toEqual(inhalt);
    expect((await b.gewichte.toArray())[0].kg).toBe(30);
  });
});

describe('Migration v2 → v3', () => {
  it('übernimmt Gewichte aus bisherigen „Wiegen“-Einträgen', async () => {
    const Dexie = (await import('dexie')).default;
    const alt = new Dexie('test-migration');
    alt.version(2).stores({ hunde: 'id, reihenfolge, geaendertAm', aufgaben: 'id, hundId, kategorie, geaendertAm', erledigt: 'id, aufgabeId, hundId, datum, geaendertAm', einstellungen: 'key' });
    await alt.table('aufgaben').add({ id: 'w', hundId: 'h', kategorie: 'gewicht', geloescht: false });
    await alt.table('erledigt').bulkAdd([
      { id: 'e1', aufgabeId: 'w', hundId: 'h', datum: '2026-11-01', produkt: '27,9', geloescht: false },
      { id: 'e2', aufgabeId: 'w', hundId: 'h', datum: '2026-12-01', produkt: '', geloescht: false },
    ]);
    alt.close();
    const neuDb = new HundeDB('test-migration');
    const g = await neuDb.gewichte.toArray();
    expect(g.map((x) => [x.datum, x.kg, x.erledigtId])).toEqual([['2026-11-01', 27.9, 'e1']]);
  });
});
