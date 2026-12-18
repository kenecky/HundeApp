import { useState } from 'react';
import { db, neu } from '../db';
import { heute, rhythmusText } from '../schedule';
import type { Aufgabe, Erledigt, Hund } from '../types';
import { KATEGORIEN, VORLAGEN } from '../vorlagen';
import { Sheet, useToast } from '../components/ui';

export function VorlagenDialog({
  hunde,
  vorhandeneTitel,
  vorauswahl,
  onClose,
}: {
  hunde: Hund[];
  vorhandeneTitel: Map<string, Set<string>>; // hundId → Titel (klein)
  vorauswahl: string[];
  onClose: () => void;
}) {
  const toast = useToast();
  const [fuer, setFuer] = useState<string[]>(vorauswahl);
  const [auswahl, setAuswahl] = useState<Set<string>>(() => new Set(VORLAGEN.filter((v) => v.standard).map((v) => v.key)));
  const [zuletzt, setZuletzt] = useState<Record<string, string>>({});

  const schonBeiAllen = (titel: string) => fuer.length > 0 && fuer.every((h) => vorhandeneTitel.get(h)?.has(titel.toLowerCase()));

  async function anlegen() {
    const aufgaben: Aufgabe[] = [];
    const erledigt: Erledigt[] = [];
    for (const v of VORLAGEN) {
      if (!auswahl.has(v.key)) continue;
      for (const hundId of fuer) {
        if (vorhandeneTitel.get(hundId)?.has(v.titel.toLowerCase())) continue;
        const a = neu({
          hundId,
          kategorie: v.kategorie,
          titel: v.titel,
          rhythmus: v.rhythmus,
          startdatum: heute(),
          vorlaufTage: v.vorlaufTage,
          aktiv: true,
          notizen: v.hinweis,
        }) as Aufgabe;
        aufgaben.push(a);
        const datum = zuletzt[v.key];
        if (datum) erledigt.push(neu({ aufgabeId: a.id, hundId, datum }) as Erledigt);
      }
    }
    await db.transaction('rw', db.aufgaben, db.erledigt, async () => {
      await db.aufgaben.bulkAdd(aufgaben);
      await db.erledigt.bulkAdd(erledigt);
    });
    toast({ text: `${aufgaben.length} Aufgaben angelegt` });
    onClose();
  }

  return (
    <Sheet
      titel="Vorlagen"
      onClose={onClose}
      aktionen={
        <button className="btn primaer klein" onClick={anlegen} disabled={fuer.length === 0 || auswahl.size === 0}>
          Anlegen
        </button>
      }
    >
      <p className="gedimmt">
        Wähle aus, was ihr braucht. Trag ein, wann es <strong>zuletzt</strong> gemacht wurde, dann rechnet die App den nächsten Termin
        richtig aus. Ohne Datum gilt die Aufgabe ab heute als fällig. Rhythmus und Datum lassen sich später anpassen.
      </p>
      <div className="feld">
        <span className="feld-label">Für</span>
        <div className="chips">
          {hunde.map((h) => (
            <label key={h.id} className="chip-auswahl" style={{ ['--hund' as string]: h.farbe }}>
              <input
                type="checkbox"
                checked={fuer.includes(h.id)}
                onChange={(x) => setFuer(x.target.checked ? [...fuer, h.id] : fuer.filter((id) => id !== h.id))}
              />
              {h.name}
            </label>
          ))}
        </div>
      </div>
      <ul className="vorlagen">
        {VORLAGEN.map((v) => {
          const vorhanden = schonBeiAllen(v.titel);
          const an = auswahl.has(v.key) && !vorhanden;
          return (
            <li key={v.key} className={an ? 'an' : ''}>
              <label className="vorlage-kopf">
                <input
                  type="checkbox"
                  disabled={vorhanden}
                  checked={an}
                  onChange={(x) => {
                    const s = new Set(auswahl);
                    if (x.target.checked) s.add(v.key);
                    else s.delete(v.key);
                    setAuswahl(s);
                  }}
                />
                <span className="karte-icon">{KATEGORIEN[v.kategorie].icon}</span>
                <span>
                  <strong>{v.titel}</strong>
                  <span className="gedimmt block-text">
                    {vorhanden ? 'bereits vorhanden' : rhythmusText(v.rhythmus)}
                    {!vorhanden && v.hinweis && ` · ${v.hinweis}`}
                  </span>
                </span>
              </label>
              {an && v.rhythmus.typ === 'intervall' && (
                <label className="vorlage-datum">
                  zuletzt am
                  <input
                    type="date"
                    max={heute()}
                    value={zuletzt[v.key] ?? ''}
                    onChange={(x) => setZuletzt({ ...zuletzt, [v.key]: x.target.value })}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
