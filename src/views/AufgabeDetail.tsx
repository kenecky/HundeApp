import { useState } from 'react';
import { erledigen, erledigungLoeschen, kgLesen } from '../db';
import { Dokumente } from '../components/Dokumente';
import type { AufgabeMitInfo } from '../hooks';
import { datumText, heute, relativText, rhythmusText } from '../schedule';
import { KATEGORIEN } from '../vorlagen';
import { Feld, HundChip, Sheet, StatusPunkt, useToast } from '../components/ui';
import { exportTermine, icsTeilen } from './KalenderExport';

export function AufgabeDetail({ e, onClose, onBearbeiten }: { e: AufgabeMitInfo; onClose: () => void; onBearbeiten: () => void }) {
  const toast = useToast();
  const [datum, setDatum] = useState(heute());
  const istGewicht = e.aufgabe.kategorie === 'gewicht';
  const istMedikament = e.aufgabe.kategorie === 'medikament';
  const [produkt, setProdukt] = useState(istGewicht ? '' : (e.aufgabe.produkt ?? ''));
  const [dosis, setDosis] = useState(e.aufgabe.dosis ?? '');
  const [charge, setCharge] = useState('');
  const [notiz, setNotiz] = useState('');
  const istImpfung = e.aufgabe.kategorie === 'impfung';

  async function eintragen() {
    if (!datum) return;
    const kg = istGewicht ? kgLesen(produkt) : null;
    if (istGewicht && produkt && !kg) return toast({ text: 'Bitte das Gewicht in kg eingeben, z. B. 28,5' });
    await erledigen(e.aufgabe, {
      datum,
      produkt: istGewicht ? undefined : produkt || undefined,
      kg: kg ?? undefined,
      dosis: istMedikament ? dosis || undefined : undefined,
      charge: charge || undefined,
      notiz: notiz || undefined,
    });
    if (istGewicht) setProdukt('');
    setCharge('');
    setNotiz('');
    setDatum(heute());
    toast({ text: `✓ Eingetragen für ${datumText(datum)}` });
  }

  async function inKalender() {
    const meldung = await icsTeilen(exportTermine([e], 12, false), `hundeapp-${e.hund.name}-${e.aufgabe.titel}.ics`.replace(/[^\w.äöüÄÖÜß-]+/g, '-'));
    if (meldung) toast({ text: meldung });
  }

  async function loeschen(id: string) {
    await erledigungLoeschen(id);
    toast({ text: 'Eintrag gelöscht' });
  }

  return (
    <Sheet
      titel={e.aufgabe.titel}
      onClose={onClose}
      aktionen={
        <button className="btn klein" onClick={onBearbeiten}>
          Bearbeiten
        </button>
      }
    >
      <div className="detail-kopf">
        <span className="detail-icon">{KATEGORIEN[e.aufgabe.kategorie].icon}</span>
        <div>
          <HundChip hund={e.hund} /> <span className="gedimmt">{KATEGORIEN[e.aufgabe.kategorie].name}</span>
          <div className="detail-faellig">
            <StatusPunkt status={e.status} />{' '}
            {e.faellig && e.tage !== null ? (
              <>
                Nächster Termin: <strong>{datumText(e.faellig)}</strong> ({relativText(e.tage)})
              </>
            ) : e.status === 'abgeschlossen' ? (
              'Abgeschlossen'
            ) : (
              'Inaktiv'
            )}
          </div>
          <div className="gedimmt">
            {rhythmusText(e.aufgabe.rhythmus)}
            {e.aufgabe.produkt && ` · ${e.aufgabe.produkt}`}
          </div>
          {e.aufgabe.dosis && <div>💊 {e.aufgabe.dosis}</div>}
          {e.aufgabe.enddatum && <div className="gedimmt">endet am {datumText(e.aufgabe.enddatum)}</div>}
        </div>
      </div>
      {e.aufgabe.notizen && <p className="notiz">{e.aufgabe.notizen}</p>}
      {e.faellig && (
        <button className="btn" onClick={inKalender}>
          📅 In den Kalender (12 Monate)
        </button>
      )}

      <section className="block">
        <h3>Erledigt eintragen</h3>
        <div className="form-raster">
          <Feld label="Datum">
            <input type="date" value={datum} max={heute()} onChange={(x) => setDatum(x.target.value)} />
          </Feld>
          <Feld label={istGewicht ? 'Gewicht (kg)' : 'Produkt / Mittel'}>
            <input
              value={produkt}
              inputMode={istGewicht ? 'decimal' : undefined}
              onChange={(x) => setProdukt(x.target.value)}
              placeholder={istGewicht ? 'z. B. 28,5' : 'optional'}
            />
          </Feld>
          {istMedikament && (
            <Feld label="Dosis">
              <input value={dosis} onChange={(x) => setDosis(x.target.value)} placeholder="z. B. 1 Tablette" />
            </Feld>
          )}
          {istImpfung && (
            <Feld label="Charge (Impfpass)">
              <input value={charge} onChange={(x) => setCharge(x.target.value)} placeholder="optional" />
            </Feld>
          )}
          <Feld label="Notiz">
            <input value={notiz} onChange={(x) => setNotiz(x.target.value)} placeholder="optional" />
          </Feld>
        </div>
        <button className="btn primaer voll" onClick={eintragen} disabled={!datum}>
          ✓ Erledigt
        </button>
      </section>

      <section className="block">
        <h3>Verlauf ({e.erledigt.length})</h3>
        {e.erledigt.length === 0 && <p className="gedimmt">Noch nie erledigt.</p>}
        <ul className="verlauf">
          {e.erledigt.map((x) => (
            <li key={x.id}>
              <div>
                <strong>{datumText(x.datum)}</strong>
                {x.produkt && ` · ${x.produkt}${istGewicht ? ' kg' : ''}`}
                {x.dosis && istMedikament && <span className="gedimmt"> · {x.dosis}</span>}
                {x.charge && <span className="gedimmt"> · Ch. {x.charge}</span>}
                {x.notiz && <div className="gedimmt">{x.notiz}</div>}
              </div>
              <button className="icon-btn" aria-label="Eintrag löschen" onClick={() => loeschen(x.id)}>
                🗑
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Dokumente hundId={e.hund.id} aufgabeId={e.aufgabe.id} kategorie={e.aufgabe.kategorie} titel="Fotos & Dokumente zu dieser Aufgabe" />
    </Sheet>
  );
}
