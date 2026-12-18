import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { Aufgabe, Einheit, Erledigt, Rhythmus, Status } from './types';

export const toISODate = (d: Date) => format(d, 'yyyy-MM-dd');
export const heute = () => toISODate(new Date());

function addIntervall(d: Date, wert: number, einheit: Einheit): Date {
  switch (einheit) {
    case 'tage':
      return addDays(d, wert);
    case 'wochen':
      return addWeeks(d, wert);
    case 'monate':
      return addMonths(d, wert);
    case 'jahre':
      return addYears(d, wert);
  }
}

export function inSaison(d: Date, saison: { vonMonat: number; bisMonat: number }): boolean {
  const m = d.getMonth() + 1;
  return saison.vonMonat <= saison.bisMonat
    ? m >= saison.vonMonat && m <= saison.bisMonat
    : m >= saison.vonMonat || m <= saison.bisMonat; // z. B. Nov–Feb
}

/** Nächster Saisonbeginn ab (inkl.) d. */
function naechsterSaisonstart(d: Date, vonMonat: number): Date {
  const start = new Date(d.getFullYear(), vonMonat - 1, 1);
  return start >= d ? start : new Date(d.getFullYear() + 1, vonMonat - 1, 1);
}

/** Letzte (jüngste) Erledigung einer Aufgabe. */
export function letzteErledigung(erledigt: Erledigt[]): Erledigt | undefined {
  return erledigt
    .filter((e) => !e.geloescht)
    .reduce<Erledigt | undefined>((a, b) => (!a || b.datum > a.datum ? b : a), undefined);
}

/**
 * Nächstes Fälligkeitsdatum (yyyy-MM-dd) oder null, wenn nichts mehr fällig ist
 * (einmalige Aufgabe erledigt).
 */
export function naechsteFaelligkeit(rhythmus: Rhythmus, startdatum: string, letzte?: string, enddatum?: string): string | null {
  const f = faelligkeitOhneEnde(rhythmus, startdatum, letzte);
  return f && enddatum && f > enddatum ? null : f;
}

function faelligkeitOhneEnde(rhythmus: Rhythmus, startdatum: string, letzte?: string): string | null {
  switch (rhythmus.typ) {
    case 'einmalig':
      return letzte ? null : rhythmus.datum;

    case 'jaehrlich': {
      // Erste Fälligkeit ab dem Tag nach der letzten Erledigung bzw. ab Startdatum
      const ref = letzte ? addDays(parseISO(letzte), 1) : parseISO(startdatum);
      let kandidat = new Date(ref.getFullYear(), rhythmus.monat - 1, rhythmus.tag);
      if (kandidat < ref) kandidat = new Date(ref.getFullYear() + 1, rhythmus.monat - 1, rhythmus.tag);
      return toISODate(kandidat);
    }

    case 'intervall': {
      let faellig = letzte
        ? addIntervall(parseISO(letzte), rhythmus.wert, rhythmus.einheit)
        : parseISO(startdatum);
      if (rhythmus.saison && !inSaison(faellig, rhythmus.saison)) {
        faellig = naechsterSaisonstart(faellig, rhythmus.saison.vonMonat);
      }
      return toISODate(faellig);
    }
  }
}

export interface AufgabenInfo {
  faellig: string | null;
  tage: number | null; // Tage bis Fälligkeit (negativ = überfällig)
  status: Status;
  letzte?: Erledigt;
}

export function aufgabenInfo(aufgabe: Aufgabe, erledigt: Erledigt[], stichtag = heute()): AufgabenInfo {
  const letzte = letzteErledigung(erledigt);
  if (!aufgabe.aktiv) return { faellig: null, tage: null, status: 'inaktiv', letzte };

  const faellig = naechsteFaelligkeit(aufgabe.rhythmus, aufgabe.startdatum, letzte?.datum, aufgabe.enddatum);
  if (!faellig) return { faellig: null, tage: null, status: 'abgeschlossen', letzte };

  const tage = differenceInCalendarDays(parseISO(faellig), parseISO(stichtag));
  let status: Status;
  if (tage < 0) status = 'ueberfaellig';
  else if (tage <= aufgabe.vorlaufTage) status = 'bald';
  else if (
    aufgabe.rhythmus.typ === 'intervall' &&
    aufgabe.rhythmus.saison &&
    !inSaison(parseISO(stichtag), aufgabe.rhythmus.saison)
  )
    status = 'pausiert';
  else status = 'ok';

  return { faellig, tage, status, letzte };
}

const EINHEIT_TEXT: Record<Einheit, [string, string]> = {
  tage: ['Tag', 'Tage'],
  wochen: ['Woche', 'Wochen'],
  monate: ['Monat', 'Monate'],
  jahre: ['Jahr', 'Jahre'],
};

export const MONATE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

export function rhythmusText(r: Rhythmus): string {
  switch (r.typ) {
    case 'einmalig':
      return `einmalig am ${datumText(r.datum)}`;
    case 'jaehrlich':
      return `jährlich am ${r.tag}. ${MONATE[r.monat - 1]}`;
    case 'intervall': {
      const [eins, mehr] = EINHEIT_TEXT[r.einheit];
      let t =
        r.wert === 1
          ? r.einheit === 'jahre'
            ? 'jährlich'
            : r.einheit === 'monate'
              ? 'monatlich'
              : r.einheit === 'wochen'
                ? 'wöchentlich'
                : 'täglich'
          : `alle ${r.wert} ${r.wert === 1 ? eins : mehr}`;
      if (r.saison) t += ` (${MONATE[r.saison.vonMonat - 1].slice(0, 3)}–${MONATE[r.saison.bisMonat - 1].slice(0, 3)})`;
      return t;
    }
  }
}

export function datumText(iso: string): string {
  return format(parseISO(iso), 'dd.MM.yyyy');
}

export function relativText(tage: number): string {
  if (tage === 0) return 'heute';
  if (tage === 1) return 'morgen';
  if (tage === -1) return 'seit gestern';
  if (tage < 0) return `seit ${-tage} Tagen`;
  if (tage < 14) return `in ${tage} Tagen`;
  if (tage < 60) return `in ${Math.round(tage / 7)} Wochen`;
  return `in ${Math.round(tage / 30)} Monaten`;
}

/**
 * Alle voraussichtlichen Termine einer Aufgabe im Zeitraum [von, bis].
 * Annahme: jede Fälligkeit wird pünktlich erledigt. Ist der nächste Termin
 * bereits überfällig, wird er an seinem Datum gezeigt und ab heute weitergerechnet.
 */
export function termineImZeitraum(
  aufgabe: Aufgabe,
  letzte: string | undefined,
  von: string,
  bis: string,
  stichtag = heute(),
): string[] {
  if (!aufgabe.aktiv) return [];
  const res: string[] = [];
  const ende = aufgabe.enddatum;
  let f = naechsteFaelligkeit(aufgabe.rhythmus, aufgabe.startdatum, letzte, ende);
  for (let i = 0; f && f <= bis && i < 800; i++) {
    if (f >= von) res.push(f);
    f = naechsteFaelligkeit(aufgabe.rhythmus, aufgabe.startdatum, f < stichtag ? stichtag : f, ende);
  }
  return res;
}
