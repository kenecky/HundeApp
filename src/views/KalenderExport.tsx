import { addMonths } from 'date-fns';
import { useState } from 'react';
import { Feld, Sheet, useToast } from '../components/ui';
import type { AufgabeMitInfo } from '../hooks';
import { icsErstellen, type IcsTermin } from '../ics';
import { heute, termineImZeitraum, toISODate } from '../schedule';
import { dateiTeilen } from '../teilen';
import type { Hund } from '../types';

/** Termine für den Export sammeln. */
export function exportTermine(aufgaben: AufgabeMitInfo[], monate: number, nurNaechster: boolean): IcsTermin[] {
  const von = heute();
  const bis = toISODate(addMonths(new Date(), monate));
  const res: IcsTermin[] = [];
  for (const e of aufgaben) {
    // überfällige Termine auf heute legen, damit sie im Kalender sichtbar sind
    const daten = termineImZeitraum(e.aufgabe, e.letzte?.datum, '0000-01-01', bis).map((d) => (d < von ? von : d));
    const eindeutig = [...new Set(daten)];
    for (const datum of nurNaechster ? eindeutig.slice(0, 1) : eindeutig) res.push({ aufgabe: e.aufgabe, hund: e.hund, datum });
  }
  return res.sort((a, b) => a.datum.localeCompare(b.datum));
}

export async function icsTeilen(termine: IcsTermin[], dateiname: string): Promise<string> {
  if (termine.length === 0) return 'Keine Termine im gewählten Zeitraum';
  const r = await dateiTeilen(icsErstellen(termine), dateiname, 'text/calendar', 'HundeApp-Termine');
  if (r === 'abgebrochen') return '';
  return r === 'geladen' ? `${termine.length} Termine gespeichert – Datei öffnen, um sie in den Kalender zu übernehmen` : `${termine.length} Termine exportiert`;
}

export function KalenderExport({ aufgaben, hunde, vorauswahl, onClose }: { aufgaben: AufgabeMitInfo[]; hunde: Hund[]; vorauswahl: string[]; onClose: () => void }) {
  const toast = useToast();
  const [fuer, setFuer] = useState<string[]>(vorauswahl);
  const [monate, setMonate] = useState(12);
  const [nurNaechster, setNurNaechster] = useState(false);

  const gewaehlt = aufgaben.filter((e) => fuer.includes(e.hund.id));
  const termine = exportTermine(gewaehlt, monate, nurNaechster);

  async function exportieren() {
    const meldung = await icsTeilen(termine, `hundeapp-termine-${heute()}.ics`);
    if (meldung) toast({ text: meldung });
    if (meldung && termine.length) onClose();
  }

  return (
    <Sheet
      titel="In den Kalender"
      onClose={onClose}
      aktionen={
        <button className="btn primaer klein" onClick={exportieren} disabled={termine.length === 0}>
          Exportieren
        </button>
      }
    >
      <p className="gedimmt">
        Erstellt eine Kalenderdatei (.ics) mit ganztägigen Terminen und einer Erinnerung am Vortag um 9 Uhr. Im Samsung-Kalender
        öffnen bzw. teilen, um sie zu übernehmen.
      </p>
      <div className="feld">
        <span className="feld-label">Für</span>
        <div className="chips">
          {hunde.map((h) => (
            <label key={h.id} className="chip-auswahl" style={{ ['--hund' as string]: h.farbe }}>
              <input type="checkbox" checked={fuer.includes(h.id)} onChange={(x) => setFuer(x.target.checked ? [...fuer, h.id] : fuer.filter((id) => id !== h.id))} />
              {h.name}
            </label>
          ))}
        </div>
      </div>
      <Feld label="Zeitraum">
        <select value={monate} onChange={(x) => setMonate(Number(x.target.value))}>
          <option value={1}>1 Monat</option>
          <option value={3}>3 Monate</option>
          <option value={6}>6 Monate</option>
          <option value={12}>12 Monate</option>
          <option value={36}>3 Jahre</option>
        </select>
      </Feld>
      <label className="schalter">
        <input type="checkbox" checked={nurNaechster} onChange={(x) => setNurNaechster(x.target.checked)} />
        Nur den jeweils nächsten Termin
      </label>
      <p>
        <strong>{termine.length}</strong> Termine aus <strong>{new Set(termine.map((t) => t.aufgabe.id)).size}</strong> Aufgaben
      </p>
      <div className="notiz klein-text">
        <strong>Gut zu wissen:</strong> Der Kalender aktualisiert sich nicht von selbst. Wird etwas früher oder später erledigt, stimmen
        spätere Termine im Kalender nicht mehr genau. Tipp: einen eigenen Kalender „Hunde“ anlegen und gelegentlich neu exportieren.
        Ein automatisch aktualisierter Kalender kommt mit der Online-Version.
      </div>
    </Sheet>
  );
}
