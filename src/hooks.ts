import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from './db';
import { aufgabenInfo, heute, type AufgabenInfo } from './schedule';
import type { Aufgabe, Erledigt, Hund } from './types';

export interface AufgabeMitInfo extends AufgabenInfo {
  aufgabe: Aufgabe;
  hund: Hund;
  erledigt: Erledigt[];
}

export interface Daten {
  hunde: Hund[];
  aufgaben: AufgabeMitInfo[];
}

/** Lädt alle (nicht gelöschten) Daten und berechnet Fälligkeiten. Datenmenge ist klein. */
export function useDaten(): Daten | undefined {
  const stichtag = useHeute();
  return useLiveQuery(async () => {
    const [hunde, aufgaben, erledigt] = await Promise.all([
      db.hunde.orderBy('reihenfolge').toArray(),
      db.aufgaben.toArray(),
      db.erledigt.toArray(),
    ]);
    const aktiveHunde = hunde.filter((h) => !h.geloescht);
    const hundMap = new Map(aktiveHunde.map((h) => [h.id, h]));
    const proAufgabe = new Map<string, Erledigt[]>();
    for (const e of erledigt) {
      if (e.geloescht) continue;
      const l = proAufgabe.get(e.aufgabeId) ?? [];
      l.push(e);
      proAufgabe.set(e.aufgabeId, l);
    }
    const liste: AufgabeMitInfo[] = [];
    for (const a of aufgaben) {
      const hund = hundMap.get(a.hundId);
      if (a.geloescht || !hund) continue;
      const es = (proAufgabe.get(a.id) ?? []).sort((x, y) => y.datum.localeCompare(x.datum));
      liste.push({ aufgabe: a, hund, erledigt: es, ...aufgabenInfo(a, es, stichtag) });
    }
    return { hunde: aktiveHunde, aufgaben: liste };
  }, [stichtag]);
}

/** Aktuelles Datum, aktualisiert sich bei Tageswechsel / Rückkehr in die App. */
export function useHeute(): string {
  const [tag, setTag] = useState(heute());
  useEffect(() => {
    const pruefen = () => setTag(heute());
    const t = setInterval(pruefen, 60_000);
    document.addEventListener('visibilitychange', pruefen);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', pruefen);
    };
  }, []);
  return tag;
}

export function sortiereNachFaelligkeit(a: AufgabeMitInfo, b: AufgabeMitInfo): number {
  if (a.faellig && b.faellig) return a.faellig.localeCompare(b.faellig);
  if (a.faellig) return -1;
  if (b.faellig) return 1;
  return a.aufgabe.titel.localeCompare(b.aufgabe.titel);
}
