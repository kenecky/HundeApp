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
