import { describe, expect, it } from 'vitest';
import { aufgabenInfo, naechsteFaelligkeit, rhythmusText } from './schedule';
import type { Aufgabe, Erledigt } from './types';

const basis = { id: 'a', erstelltAm: '', geaendertAm: '', geloescht: false };

function aufgabe(teil: Partial<Aufgabe>): Aufgabe {
  return {
    ...basis,
    hundId: 'h',
    kategorie: 'pflege',
    titel: 'Test',
    rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen' },
    startdatum: '2026-01-01',
    vorlaufTage: 3,
    aktiv: true,
    ...teil,
  };
}

const erl = (datum: string, geloescht = false): Erledigt => ({
  ...basis,
  id: datum,
  aufgabeId: 'a',
  hundId: 'h',
  datum,
  geloescht,
});

describe('naechsteFaelligkeit', () => {
  it('Intervall: ohne Erledigung = Startdatum', () => {
    expect(naechsteFaelligkeit({ typ: 'intervall', wert: 3, einheit: 'monate' }, '2026-05-10')).toBe('2026-05-10');
  });

  it('Intervall: ab letzter Erledigung', () => {
    expect(naechsteFaelligkeit({ typ: 'intervall', wert: 3, einheit: 'monate' }, '2026-01-01', '2026-02-15')).toBe('2026-05-15');
    expect(naechsteFaelligkeit({ typ: 'intervall', wert: 4, einheit: 'wochen' }, '2026-01-01', '2026-03-01')).toBe('2026-03-29');
  });

  it('Saison: Fälligkeit außerhalb wird auf Saisonbeginn geschoben', () => {
    const r = { typ: 'intervall', wert: 4, einheit: 'wochen', saison: { vonMonat: 3, bisMonat: 10 } } as const;
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-10-20')).toBe('2027-03-01');
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-06-01')).toBe('2026-06-29');
  });

  it('Saison über den Jahreswechsel', () => {
    const r = { typ: 'intervall', wert: 2, einheit: 'monate', saison: { vonMonat: 11, bisMonat: 2 } } as const;
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-01-15')).toBe('2026-11-01');
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-11-10')).toBe('2027-01-10');
  });

  it('Jährlich fester Termin', () => {
    const r = { typ: 'jaehrlich', monat: 2, tag: 15 } as const;
    expect(naechsteFaelligkeit(r, '2026-01-10')).toBe('2026-02-15');
    expect(naechsteFaelligkeit(r, '2026-03-01')).toBe('2027-02-15');
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-02-10')).toBe('2026-02-15');
    expect(naechsteFaelligkeit(r, '2026-01-01', '2026-02-15')).toBe('2027-02-15');
  });

  it('Einmalig', () => {
    expect(naechsteFaelligkeit({ typ: 'einmalig', datum: '2026-04-01' }, '2026-01-01')).toBe('2026-04-01');
    expect(naechsteFaelligkeit({ typ: 'einmalig', datum: '2026-04-01' }, '2026-01-01', '2026-04-01')).toBeNull();
  });
});

describe('aufgabenInfo', () => {
  it('Status überfällig / bald / ok', () => {
    const a = aufgabe({});
    expect(aufgabenInfo(a, [erl('2026-01-01')], '2026-02-01').status).toBe('ueberfaellig');
    expect(aufgabenInfo(a, [erl('2026-01-01')], '2026-01-27').status).toBe('bald');
    expect(aufgabenInfo(a, [erl('2026-01-01')], '2026-01-10').status).toBe('ok');
  });

  it('nimmt die jüngste nicht gelöschte Erledigung', () => {
    const a = aufgabe({});
    const info = aufgabenInfo(a, [erl('2026-01-01'), erl('2026-03-01', true), erl('2026-02-01')], '2026-02-02');
    expect(info.letzte?.datum).toBe('2026-02-01');
    expect(info.faellig).toBe('2026-03-01');
  });

  it('pausiert außerhalb der Saison', () => {
    const a = aufgabe({ rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen', saison: { vonMonat: 3, bisMonat: 10 } } });
    expect(aufgabenInfo(a, [erl('2026-10-20')], '2026-12-01').status).toBe('pausiert');
  });

  it('inaktiv und abgeschlossen', () => {
    expect(aufgabenInfo(aufgabe({ aktiv: false }), []).status).toBe('inaktiv');
    const einmal = aufgabe({ rhythmus: { typ: 'einmalig', datum: '2026-04-01' } });
    expect(aufgabenInfo(einmal, [erl('2026-04-02')]).status).toBe('abgeschlossen');
  });
});

describe('rhythmusText', () => {
  it('formatiert', () => {
    expect(rhythmusText({ typ: 'intervall', wert: 4, einheit: 'wochen' })).toBe('alle 4 Wochen');
    expect(rhythmusText({ typ: 'intervall', wert: 1, einheit: 'jahre' })).toBe('jährlich');
    expect(rhythmusText({ typ: 'intervall', wert: 4, einheit: 'wochen', saison: { vonMonat: 3, bisMonat: 10 } })).toBe('alle 4 Wochen (Mär–Okt)');
    expect(rhythmusText({ typ: 'jaehrlich', monat: 2, tag: 15 })).toBe('jährlich am 15. Februar');
  });
});

describe('Enddatum (z. B. Medikamenten-Kur)', () => {
  it('keine Termine nach dem Enddatum → abgeschlossen', () => {
    const kur = aufgabe({ kategorie: 'medikament', rhythmus: { typ: 'intervall', wert: 1, einheit: 'tage' }, startdatum: '2026-12-01', enddatum: '2026-12-05' });
    expect(aufgabenInfo(kur, [erl('2026-12-04')], '2026-12-04').faellig).toBe('2026-12-05');
    expect(aufgabenInfo(kur, [erl('2026-12-05')], '2026-12-05').status).toBe('abgeschlossen');
  });
});
