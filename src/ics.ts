import { addDays, format, parseISO } from 'date-fns';
import { rhythmusText } from './schedule';
import type { Aufgabe, Hund } from './types';
import { KATEGORIEN } from './vorlagen';

export interface IcsTermin {
  aufgabe: Aufgabe;
  hund: Hund;
  datum: string; // yyyy-MM-dd
}

/** Text nach RFC 5545 maskieren. */
export function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Zeilen > 75 Bytes falten (UTF-8-sicher). */
export function falten(zeile: string): string {
  const enc = new TextEncoder();
  if (enc.encode(zeile).length <= 75) return zeile;
  const teile: string[] = [];
  let aktuell = '';
  let bytes = 0;
  for (const ch of zeile) {
    const n = enc.encode(ch).length;
    const max = teile.length === 0 ? 75 : 74; // Folgezeilen beginnen mit Leerzeichen
    if (bytes + n > max) {
      teile.push(aktuell);
      aktuell = '';
      bytes = 0;
    }
    aktuell += ch;
    bytes += n;
  }
  teile.push(aktuell);
  return teile.join('\r\n ');
}

const kompakt = (iso: string) => iso.replace(/-/g, '');

export function icsErstellen(termine: IcsTermin[], jetzt = new Date()): string {
  const stamp = jetzt.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const z: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HundeApp//Luke und Lando//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:HundeApp',
  ];
  for (const { aufgabe, hund, datum } of termine) {
    const titel = `${hund.name}: ${aufgabe.titel}`;
    const beschreibung = [
      KATEGORIEN[aufgabe.kategorie].name,
      rhythmusText(aufgabe.rhythmus),
      aufgabe.produkt && `Mittel: ${aufgabe.produkt}`,
      aufgabe.notizen,
      'Erstellt mit der HundeApp – nach dem Erledigen bitte in der App abhaken.',
    ]
      .filter(Boolean)
      .join('\n');
    z.push(
      'BEGIN:VEVENT',
      `UID:${aufgabe.id}-${kompakt(datum)}@hundeapp`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${kompakt(datum)}`,
      `DTEND;VALUE=DATE:${format(addDays(parseISO(datum), 1), 'yyyyMMdd')}`,
      `SUMMARY:${icsText(titel)}`,
      `DESCRIPTION:${icsText(beschreibung)}`,
      `CATEGORIES:${icsText(KATEGORIEN[aufgabe.kategorie].name)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(titel)}`,
      'TRIGGER:-PT15H', // Vortag 9:00 Uhr
      'END:VALARM',
      'END:VEVENT',
    );
  }
  z.push('END:VCALENDAR');
  return z.map(falten).join('\r\n') + '\r\n';
}
