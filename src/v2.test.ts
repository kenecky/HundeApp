import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { HundeDB, neu } from './db';
import { benachrichtigungsText, faelligeAufgaben, sollErinnern } from './faellig';
import { falten, icsErstellen, icsText } from './ics';
import { termineImZeitraum } from './schedule';
import type { Aufgabe, Hund } from './types';

const basis = { erstelltAm: '', geaendertAm: '', geloescht: false };
const hund: Hund = { ...basis, id: 'h1', name: 'Luke', farbe: '#000', reihenfolge: 0 };
const aufgabe = (teil: Partial<Aufgabe> = {}): Aufgabe => ({
  ...basis,
  id: 'a1',
  hundId: 'h1',
  kategorie: 'pflege',
  titel: 'Krallen schneiden',
  rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen' },
  startdatum: '2026-01-01',
  vorlaufTage: 3,
  aktiv: true,
  ...teil,
});

describe('termineImZeitraum', () => {
  it('projiziert wiederkehrende Termine', () => {
    expect(termineImZeitraum(aufgabe(), '2026-12-01', '2026-12-01', '2027-02-28', '2026-12-10')).toEqual([
      '2026-12-29',
      '2027-01-26',
      '2027-02-23',
    ]);
  });
  it('überfällig: am Datum zeigen, ab heute weiterrechnen', () => {
    expect(termineImZeitraum(aufgabe(), '2026-10-01', '2026-10-01', '2027-01-31', '2026-12-10')).toEqual([
      '2026-10-29',
      '2027-01-07',
    ]);
  });
  it('respektiert Saison und einmalige Termine', () => {
    const zecken = aufgabe({ rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen', saison: { vonMonat: 3, bisMonat: 10 } } });
    expect(termineImZeitraum(zecken, '2026-10-15', '2026-10-01', '2027-04-30', '2026-10-20')).toEqual(['2027-03-01', '2027-03-29', '2027-04-26']);
    const einmal = aufgabe({ rhythmus: { typ: 'einmalig', datum: '2027-01-05' } });
    expect(termineImZeitraum(einmal, undefined, '2026-12-01', '2027-12-31', '2026-12-10')).toEqual(['2027-01-05']);
    expect(termineImZeitraum(aufgabe({ aktiv: false }), undefined, '2026-01-01', '2027-01-01')).toEqual([]);
  });
});

describe('ICS', () => {
  it('maskiert und faltet', () => {
    expect(icsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const lang = 'DESCRIPTION:' + 'ä'.repeat(60);
    const gefaltet = falten(lang);
    for (const z of gefaltet.split('\r\n')) expect(new TextEncoder().encode(z).length).toBeLessThanOrEqual(75);
    expect(gefaltet.split('\r\n').map((z, i) => (i ? z.slice(1) : z)).join('')).toBe(lang);
  });
  it('erzeugt ganztägige Termine mit Erinnerung', () => {
    const ics = icsErstellen([{ aufgabe: aufgabe(), hund, datum: '2026-12-31' }], new Date('2026-12-18T10:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('UID:a1-20261231@hundeapp');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101');
    expect(ics).toContain('DTSTAMP:20261218T100000Z');
    expect(ics).toContain('SUMMARY:Luke: Krallen schneiden');
    expect(ics).toContain('TRIGGER:-PT15H');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('fällige Aufgaben (für Benachrichtigungen)', () => {
  it('findet überfällige und heute fällige, fasst Text zusammen', async () => {
    const d = new HundeDB('test-faellig');
    const lando = neu({ name: 'Lando', farbe: '#111', reihenfolge: 1 }) as Hund;
    await d.hunde.bulkAdd([hund, lando]);
    await d.aufgaben.bulkAdd([
      aufgabe({ id: 'k1', startdatum: '2026-12-10' }),
      aufgabe({ id: 'k2', hundId: lando.id, startdatum: '2026-12-18' }),
      aufgabe({ id: 'w1', titel: 'Wurmkur', startdatum: '2026-12-25' }),
    ]);
    const heute = await faelligeAufgaben(d, 0, '2026-12-18');
    expect(heute.map((e) => e.aufgabe.id)).toEqual(['k1', 'k2']);
    expect(benachrichtigungsText(heute)).toEqual({
      titel: '2 Aufgaben fällig (1 überfällig)',
      text: '⚠️ Krallen schneiden (Luke & Lando)',
    });
    expect((await faelligeAufgaben(d, 7, '2026-12-18')).length).toBe(3);
  });
});

describe('sollErinnern', () => {
  const basis = { an: true, stunde: 9, tag: '2026-12-18', letzte: '2026-12-17' };
  it('tagsüber, eingeschaltet, heute noch nicht', () => expect(sollErinnern(basis)).toBe(true));
  it('nicht wenn aus', () => expect(sollErinnern({ ...basis, an: false })).toBe(false));
  it('nicht nachts', () => {
    expect(sollErinnern({ ...basis, stunde: 6 })).toBe(false);
    expect(sollErinnern({ ...basis, stunde: 21 })).toBe(false);
    expect(sollErinnern({ ...basis, stunde: 7 })).toBe(true);
  });
  it('höchstens einmal am Tag', () => expect(sollErinnern({ ...basis, letzte: '2026-12-18' })).toBe(false));
});
