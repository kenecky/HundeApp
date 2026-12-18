import { useState } from 'react';
import { aufgabeLoeschen, aufgabeSpeichern, db, neu } from '../db';
import { heute, MONATE } from '../schedule';
import type { Aufgabe, Einheit, Hund, Kategorie, Rhythmus } from '../types';
import { KATEGORIEN } from '../vorlagen';
import { Feld, Sheet, useToast } from '../components/ui';

type RTyp = Rhythmus['typ'];

export function AufgabeForm({
  aufgabe,
  hunde,
  vorauswahl,
  hatVerlauf,
  onClose,
}: {
  aufgabe?: Aufgabe; // undefined = neu
  hunde: Hund[];
  vorauswahl: string[]; // Hunde-IDs für neue Aufgabe
  hatVerlauf: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const r = aufgabe?.rhythmus;
  const [titel, setTitel] = useState(aufgabe?.titel ?? '');
  const [kategorie, setKategorie] = useState<Kategorie>(aufgabe?.kategorie ?? 'pflege');
  const [produkt, setProdukt] = useState(aufgabe?.produkt ?? '');
  const [typ, setTyp] = useState<RTyp>(r?.typ ?? 'intervall');
  const [wert, setWert] = useState(r?.typ === 'intervall' ? r.wert : 4);
  const [einheit, setEinheit] = useState<Einheit>(r?.typ === 'intervall' ? r.einheit : 'wochen');
  const [mitSaison, setMitSaison] = useState(r?.typ === 'intervall' && !!r.saison);
  const [von, setVon] = useState(r?.typ === 'intervall' && r.saison ? r.saison.vonMonat : 3);
  const [bis, setBis] = useState(r?.typ === 'intervall' && r.saison ? r.saison.bisMonat : 10);
  const [monat, setMonat] = useState(r?.typ === 'jaehrlich' ? r.monat : 1);
  const [tag, setTag] = useState(r?.typ === 'jaehrlich' ? r.tag : 1);
  const [einmalDatum, setEinmalDatum] = useState(r?.typ === 'einmalig' ? r.datum : heute());
  const [startdatum, setStartdatum] = useState(aufgabe?.startdatum ?? heute());
  const [vorlauf, setVorlauf] = useState(aufgabe?.vorlaufTage ?? 3);
  const [dosis, setDosis] = useState(aufgabe?.dosis ?? '');
  const [mitEnde, setMitEnde] = useState(!!aufgabe?.enddatum);
  const [enddatum, setEnddatum] = useState(aufgabe?.enddatum ?? heute());
  const [aktiv, setAktiv] = useState(aufgabe?.aktiv ?? true);
  const [notizen, setNotizen] = useState(aufgabe?.notizen ?? '');
  const [fuer, setFuer] = useState<string[]>(vorauswahl);

  const gueltig = titel.trim() !== '' && (aufgabe || fuer.length > 0) && (typ !== 'intervall' || wert >= 1);

  function rhythmus(): Rhythmus {
    if (typ === 'jaehrlich') return { typ, monat, tag };
    if (typ === 'einmalig') return { typ, datum: einmalDatum };
    return { typ, wert, einheit, ...(mitSaison ? { saison: { vonMonat: von, bisMonat: bis } } : {}) };
  }

  async function speichern() {
    if (!gueltig) return;
    const daten = {
      titel: titel.trim(),
      kategorie,
      produkt: produkt.trim() || undefined,
      rhythmus: rhythmus(),
      startdatum,
      vorlaufTage: vorlauf,
      dosis: dosis.trim() || undefined,
      enddatum: typ === 'intervall' && mitEnde ? enddatum : undefined,
      aktiv,
      notizen: notizen.trim() || undefined,
    };
    if (aufgabe) {
      await aufgabeSpeichern({ ...aufgabe, ...daten });
    } else {
      await db.aufgaben.bulkAdd(fuer.map((hundId) => neu({ ...daten, hundId }) as Aufgabe));
    }
    toast({ text: 'Gespeichert' });
    onClose();
  }

  async function loeschen() {
    if (!aufgabe || !confirm(`„${aufgabe.titel}“ samt Verlauf löschen?`)) return;
    await aufgabeLoeschen(aufgabe.id);
    toast({ text: 'Aufgabe gelöscht' });
    onClose();
  }

  const tageImMonat = new Date(2024, monat, 0).getDate();

  return (
    <Sheet
      titel={aufgabe ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}
      onClose={onClose}
      aktionen={
        <button className="btn primaer klein" onClick={speichern} disabled={!gueltig}>
          Speichern
        </button>
      }
    >
      <div className="form-raster">
        {!aufgabe && (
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
        )}
        <Feld label="Titel">
          <input value={titel} onChange={(x) => setTitel(x.target.value)} placeholder="z. B. Krallen schneiden" />
        </Feld>
        <Feld label="Kategorie">
          <select value={kategorie} onChange={(x) => setKategorie(x.target.value as Kategorie)}>
            {(Object.keys(KATEGORIEN) as Kategorie[]).map((k) => (
              <option key={k} value={k}>
                {KATEGORIEN[k].icon} {KATEGORIEN[k].name}
              </option>
            ))}
          </select>
        </Feld>
        <Feld label={kategorie === 'medikament' ? 'Medikament' : 'Produkt / Mittel'} hinweis="Wird beim Erledigen vorgeschlagen">
          <input value={produkt} onChange={(x) => setProdukt(x.target.value)} placeholder={kategorie === 'medikament' ? 'z. B. Metacam' : 'optional'} />
        </Feld>
        {(kategorie === 'medikament' || dosis) && (
          <Feld label="Dosis">
            <input value={dosis} onChange={(x) => setDosis(x.target.value)} placeholder="z. B. 1 Tablette morgens zum Futter" />
          </Feld>
        )}

        <div className="feld">
          <span className="feld-label">Rhythmus</span>
          <div className="segment">
            {(
              [
                ['intervall', 'Regelmäßig'],
                ['jaehrlich', 'Fester Termin'],
                ['einmalig', 'Einmalig'],
              ] as [RTyp, string][]
            ).map(([t, l]) => (
              <button key={t} className={typ === t ? 'aktiv' : ''} onClick={() => setTyp(t)} type="button">
                {l}
              </button>
            ))}
          </div>
        </div>

        {typ === 'intervall' && (
          <>
            <div className="feld-reihe">
              <Feld label="Alle">
                <input type="number" min={1} inputMode="numeric" value={wert} onChange={(x) => setWert(Math.max(1, Number(x.target.value) || 1))} />
              </Feld>
              <Feld label="Einheit">
                <select value={einheit} onChange={(x) => setEinheit(x.target.value as Einheit)}>
                  <option value="tage">Tage</option>
                  <option value="wochen">Wochen</option>
                  <option value="monate">Monate</option>
                  <option value="jahre">Jahre</option>
                </select>
              </Feld>
            </div>
            <label className="schalter">
              <input type="checkbox" checked={mitSaison} onChange={(x) => setMitSaison(x.target.checked)} />
              Nur in bestimmten Monaten (Saison)
            </label>
            {mitSaison && (
              <div className="feld-reihe">
                <Feld label="Von">
                  <select value={von} onChange={(x) => setVon(Number(x.target.value))}>
                    {MONATE.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Feld>
                <Feld label="Bis">
                  <select value={bis} onChange={(x) => setBis(Number(x.target.value))}>
                    {MONATE.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Feld>
              </div>
            )}
            <label className="schalter">
              <input type="checkbox" checked={mitEnde} onChange={(x) => setMitEnde(x.target.checked)} />
              {kategorie === 'medikament' ? 'Kur endet am' : 'Endet an einem Datum'}
            </label>
            {mitEnde && (
              <Feld label="Letzter Termin spätestens am">
                <input type="date" value={enddatum} onChange={(x) => setEnddatum(x.target.value || heute())} />
              </Feld>
            )}
            {!hatVerlauf && (
              <Feld label="Erste Fälligkeit" hinweis="Danach zählt der Rhythmus ab dem letzten Erledigt-Datum">
                <input type="date" value={startdatum} onChange={(x) => setStartdatum(x.target.value || heute())} />
              </Feld>
            )}
          </>
        )}

        {typ === 'jaehrlich' && (
          <div className="feld-reihe">
            <Feld label="Tag">
              <select value={Math.min(tag, tageImMonat)} onChange={(x) => setTag(Number(x.target.value))}>
                {Array.from({ length: tageImMonat }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}.
                  </option>
                ))}
              </select>
            </Feld>
            <Feld label="Monat">
              <select value={monat} onChange={(x) => setMonat(Number(x.target.value))}>
                {MONATE.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </Feld>
          </div>
        )}

        {typ === 'einmalig' && (
          <Feld label="Datum">
            <input type="date" value={einmalDatum} onChange={(x) => setEinmalDatum(x.target.value || heute())} />
          </Feld>
        )}

        <Feld label="Vorwarnung (Tage vorher)" hinweis="Ab dann gilt die Aufgabe als „bald fällig“">
          <input type="number" min={0} inputMode="numeric" value={vorlauf} onChange={(x) => setVorlauf(Math.max(0, Number(x.target.value) || 0))} />
        </Feld>
        <Feld label="Notizen">
          <textarea rows={3} value={notizen} onChange={(x) => setNotizen(x.target.value)} placeholder="z. B. Dosierung, Tierarzt-Hinweis" />
        </Feld>
        {aufgabe && (
          <label className="schalter">
            <input type="checkbox" checked={aktiv} onChange={(x) => setAktiv(x.target.checked)} />
            Aktiv (inaktive Aufgaben erscheinen nicht in der Übersicht)
          </label>
        )}
        {aufgabe && (
          <button className="btn gefahr voll" onClick={loeschen}>
            Aufgabe löschen
          </button>
        )}
      </div>
    </Sheet>
  );
}
