import { differenceInMonths, parseISO } from 'date-fns';
import { useEffect, useState } from 'react';
import { hundSpeichern } from '../db';
import type { AufgabeMitInfo } from '../hooks';
import { datumText } from '../schedule';
import type { Hund } from '../types';
import { Avatar, Feld, useToast } from '../components/ui';
import { Dokumente } from '../components/Dokumente';
import { GewichtBereich } from '../components/GewichtBereich';

function alterText(geburtsdatum?: string): string | null {
  if (!geburtsdatum) return null;
  const m = differenceInMonths(new Date(), parseISO(geburtsdatum));
  if (m < 0) return null;
  const j = Math.floor(m / 12);
  const rest = m % 12;
  if (j === 0) return `${rest} Monate`;
  return rest ? `${j} J. ${rest} M.` : `${j} Jahre`;
}

/** Bild auf max. 320 px verkleinern und als JPEG-Data-URL speichern. */
async function fotoVerkleinern(datei: File): Promise<string> {
  const bild = await createImageBitmap(datei);
  const max = 320;
  const f = Math.min(1, max / Math.max(bild.width, bild.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bild.width * f);
  canvas.height = Math.round(bild.height * f);
  canvas.getContext('2d')!.drawImage(bild, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function ProfilUebersicht({ hunde, aufgaben, onWaehlen }: { hunde: Hund[]; aufgaben: AufgabeMitInfo[]; onWaehlen: (id: string) => void }) {
  return (
    <div className="liste">
      {hunde.map((h) => {
        const eigene = aufgaben.filter((a) => a.hund.id === h.id);
        const ueber = eigene.filter((a) => a.status === 'ueberfaellig').length;
        return (
          <button key={h.id} className="profil-karte" onClick={() => onWaehlen(h.id)}>
            <Avatar hund={h} groesse={64} />
            <span>
              <strong>{h.name}</strong>
              <span className="gedimmt block-text">{[h.rasse, alterText(h.geburtsdatum)].filter(Boolean).join(' · ') || 'Profil ausfüllen'}</span>
              <span className="block-text">
                {eigene.length} Aufgaben{ueber > 0 && <span className="text-rot"> · {ueber} überfällig</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Profil({ hund, aufgaben, onOeffnen }: { hund: Hund; aufgaben: AufgabeMitInfo[]; onOeffnen: (id: string) => void }) {
  const toast = useToast();
  const [h, setH] = useState<Hund>(hund);
  useEffect(() => setH(hund), [hund.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const geaendert = JSON.stringify(h) !== JSON.stringify(hund);

  const setze = <K extends keyof Hund>(k: K, v: Hund[K]) => setH({ ...h, [k]: v });
  const text = (k: keyof Hund, label: string, ph?: string) => (
    <Feld label={label}>
      <input value={(h[k] as string) ?? ''} placeholder={ph} onChange={(x) => setze(k, (x.target.value || undefined) as never)} />
    </Feld>
  );

  async function speichern() {
    if (!h.name.trim()) return;
    await hundSpeichern({ ...h, name: h.name.trim() });
    toast({ text: 'Profil gespeichert' });
  }

  const medikamente = aufgaben.filter(
    (a) => a.hund.id === hund.id && a.aufgabe.kategorie === 'medikament' && a.status !== 'inaktiv' && a.status !== 'abgeschlossen',
  );

  // Impfhistorie: alle Erledigungen von Impf-Aufgaben
  const impfungen = aufgaben
    .filter((a) => a.hund.id === hund.id && a.aufgabe.kategorie === 'impfung')
    .flatMap((a) => a.erledigt.map((e) => ({ e, titel: a.aufgabe.titel })))
    .sort((a, b) => b.e.datum.localeCompare(a.e.datum));

  return (
    <div className="liste">
      <div className="profil-kopf">
        <label className="foto-wahl" aria-label="Foto ändern">
          <Avatar hund={h} groesse={96} />
          <span className="foto-btn">📷</span>
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={async (x) => {
              const f = x.target.files?.[0];
              if (f) setze('foto', await fotoVerkleinern(f));
            }}
          />
        </label>
        <div>
          <h2>{h.name || '–'}</h2>
          <div className="gedimmt">{alterText(h.geburtsdatum)}</div>
        </div>
      </div>

      <GewichtBereich hund={hund} />

      <section className="block">
        <h3>💊 Aktuelle Medikamente</h3>
        {medikamente.length === 0 ? (
          <p className="gedimmt">Keine. Neue Medikamente im Pflegeplan über „+ Aufgabe“ mit Kategorie „Medikament“ anlegen.</p>
        ) : (
          <ul className="verlauf">
            {medikamente.map((m) => (
              <li key={m.aufgabe.id} onClick={() => onOeffnen(m.aufgabe.id)} className="klickbar">
                <div>
                  <strong>{m.aufgabe.produkt || m.aufgabe.titel}</strong>
                  {m.aufgabe.dosis && <span> · {m.aufgabe.dosis}</span>}
                  <div className="gedimmt klein-text">
                    {m.faellig && `nächste Gabe ${datumText(m.faellig)}`}
                    {m.aufgabe.enddatum && ` · bis ${datumText(m.aufgabe.enddatum)}`}
                  </div>
                </div>
                <span className="gedimmt">›</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="block">
        <h3>💉 Impfhistorie</h3>
        {impfungen.length === 0 ? (
          <p className="gedimmt">Noch keine Impfungen eingetragen.</p>
        ) : (
          <ul className="verlauf">
            {impfungen.map(({ e, titel }) => (
              <li key={e.id}>
                <div>
                  <strong>{datumText(e.datum)}</strong> · {titel.replace(/^Impfung\s*/, '')}
                  {(e.produkt || e.charge) && (
                    <div className="gedimmt">
                      {e.produkt}
                      {e.charge && ` · Ch. ${e.charge}`}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dokumente hundId={hund.id} />

      <section className="block form-raster">
        <h3>📇 Stammdaten</h3>
        <Feld label="Name">
          <input value={h.name} onChange={(x) => setze('name', x.target.value)} />
        </Feld>
        <div className="feld-reihe">
          <Feld label="Geburtsdatum">
            <input type="date" value={h.geburtsdatum ?? ''} onChange={(x) => setze('geburtsdatum', x.target.value || undefined)} />
          </Feld>
          <Feld label="Farbe in der App">
            <input type="color" value={h.farbe} onChange={(x) => setze('farbe', x.target.value)} />
          </Feld>
        </div>
        {text('rasse', 'Rasse')}
        <label className="schalter">
          <input type="checkbox" checked={!!h.kastriert} onChange={(x) => setze('kastriert', x.target.checked)} />
          Kastriert
        </label>
        {text('chipnummer', 'Chipnummer', '15-stellig')}
        {text('heimtierausweisNr', 'EU-Heimtierausweis-Nr.')}
        {text('tierarzt', 'Tierarzt', 'Name, Telefon')}
        {text('futter', 'Futter', 'Sorte, Menge')}
        {text('allergien', 'Allergien / Unverträglichkeiten')}
        <Feld label="Notizen">
          <textarea rows={3} value={h.notizen ?? ''} onChange={(x) => setze('notizen', x.target.value || undefined)} />
        </Feld>
      </section>


      {geaendert && (
        <div className="speichern-leiste">
          <button className="btn" onClick={() => setH(hund)}>
            Verwerfen
          </button>
          <button className="btn primaer" onClick={speichern} disabled={!h.name.trim()}>
            Speichern
          </button>
        </div>
      )}
    </div>
  );
}
