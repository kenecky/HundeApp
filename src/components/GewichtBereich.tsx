import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, gewichtHinzufuegen, gewichtLoeschen, kgLesen } from '../db';
import { datumText, heute } from '../schedule';
import type { Hund } from '../types';
import { GewichtDiagramm, kgText } from './GewichtDiagramm';
import { useToast } from './ui';

export function GewichtBereich({ hund }: { hund: Hund }) {
  const toast = useToast();
  const werte = useLiveQuery(
    async () => (await db.gewichte.where('hundId').equals(hund.id).toArray()).filter((g) => !g.geloescht).sort((a, b) => b.datum.localeCompare(a.datum)),
    [hund.id],
  );
  const [kg, setKg] = useState('');
  const [datum, setDatum] = useState(heute());
  const [alle, setAlle] = useState(false);

  async function speichern() {
    const wert = kgLesen(kg);
    if (!wert) return toast({ text: 'Bitte ein Gewicht in kg eingeben, z. B. 28,5' });
    await gewichtHinzufuegen(hund.id, datum, wert);
    setKg('');
    toast({ text: `${kgText(wert)} gespeichert` });
  }

  if (!werte) return null;
  const aktuell = werte[0];
  const vorher = werte[1];
  const diff = aktuell && vorher ? Math.round((aktuell.kg - vorher.kg) * 100) / 100 : null;
  const sichtbar = alle ? werte : werte.slice(0, 5);

  return (
    <section className="block">
      <h3>⚖️ Gewicht</h3>
      {aktuell ? (
        <div className="kennzahl">
          <span className="kennzahl-wert">{kgText(aktuell.kg)}</span>
          <span className="gedimmt">
            am {datumText(aktuell.datum)}
            {diff !== null && diff !== 0 && ` · ${diff > 0 ? '+' : '−'}${kgText(Math.abs(diff))} zur Messung davor`}
            {diff === 0 && ' · unverändert'}
          </span>
        </div>
      ) : (
        <p className="gedimmt">Noch kein Gewicht eingetragen.</p>
      )}
      {werte.length >= 2 && <GewichtDiagramm werte={werte} farbe={hund.farbe} />}

      <div className="gewicht-eingabe">
        <input inputMode="decimal" placeholder="kg, z. B. 28,5" value={kg} onChange={(e) => setKg(e.target.value)} aria-label="Gewicht in kg" />
        <input type="date" value={datum} max={heute()} onChange={(e) => setDatum(e.target.value || heute())} aria-label="Datum" />
        <button className="btn primaer" onClick={speichern} disabled={!kg}>
          +
        </button>
      </div>

      {werte.length > 0 && (
        <ul className="verlauf">
          {sichtbar.map((g) => (
            <li key={g.id}>
              <span>
                <strong>{kgText(g.kg)}</strong> <span className="gedimmt">· {datumText(g.datum)}</span>
              </span>
              <button
                className="icon-btn"
                aria-label="Messung löschen"
                onClick={async () => {
                  await gewichtLoeschen(g);
                  toast({ text: 'Messung gelöscht' });
                }}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}
      {werte.length > 5 && (
        <button className="btn klein" onClick={() => setAlle(!alle)}>
          {alle ? 'Weniger anzeigen' : `Alle ${werte.length} Messungen`}
        </button>
      )}
    </section>
  );
}
