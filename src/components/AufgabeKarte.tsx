import { erledigen, erledigungLoeschen } from '../db';
import type { AufgabeMitInfo } from '../hooks';
import { datumText, heute, relativText, rhythmusText } from '../schedule';
import { KATEGORIEN } from '../vorlagen';
import { HundChip, StatusPunkt, useToast } from './ui';

/** Ein-Tipp-Erledigen mit Rückgängig. */
export function useErledigen() {
  const toast = useToast();
  return async (eintraege: AufgabeMitInfo[]) => {
    const ids = await Promise.all(eintraege.map((e) => erledigen(e.aufgabe, { datum: heute() })));
    const namen = eintraege.map((e) => e.hund.name).join(' & ');
    toast({
      text: `✓ ${eintraege[0].aufgabe.titel} – ${namen}`,
      aktion: { label: 'Rückgängig', onClick: () => ids.forEach((id) => erledigungLoeschen(id)) },
    });
  };
}

function FaelligText({ e }: { e: AufgabeMitInfo }) {
  if (e.status === 'abgeschlossen') return <>abgeschlossen</>;
  if (e.status === 'inaktiv') return <>inaktiv</>;
  if (!e.faellig || e.tage === null) return null;
  if (e.status === 'pausiert') return <>pausiert bis {datumText(e.faellig)}</>;
  return (
    <>
      {e.tage < 0 ? 'fällig ' : ''}
      {relativText(e.tage)} · {datumText(e.faellig)}
    </>
  );
}

/** Karte für eine Aufgabe eines Hundes. */
export function AufgabeKarte({
  e,
  mitHund,
  onOeffnen,
}: {
  e: AufgabeMitInfo;
  mitHund?: boolean;
  onOeffnen: (id: string) => void;
}) {
  const erledigenJetzt = useErledigen();
  const kannErledigen = e.status !== 'abgeschlossen' && e.status !== 'inaktiv';
  // Beim Wiegen braucht es einen Wert → Detail mit Eingabefeld öffnen
  const abhaken = () => (e.aufgabe.kategorie === 'gewicht' ? onOeffnen(e.aufgabe.id) : erledigenJetzt([e]));
  return (
    <article className={`karte s-${e.status}`}>
      <button className="karte-haupt" onClick={() => onOeffnen(e.aufgabe.id)}>
        <span className="karte-icon">{KATEGORIEN[e.aufgabe.kategorie].icon}</span>
        <span className="karte-text">
          <span className="karte-titel">
            {e.aufgabe.titel} {mitHund && <HundChip hund={e.hund} />}
          </span>
          <span className="karte-sub">
            <StatusPunkt status={e.status} /> <FaelligText e={e} />
          </span>
          <span className="karte-sub2">
            {e.aufgabe.dosis && `💊 ${e.aufgabe.dosis} · `}
            {rhythmusText(e.aufgabe.rhythmus)}
            {e.letzte && ` · zuletzt ${datumText(e.letzte.datum)}`}
          </span>
        </span>
      </button>
      {kannErledigen && (
        <button className="erledigt-btn" onClick={abhaken} aria-label={`${e.aufgabe.titel} für ${e.hund.name} erledigt`}>
          ✓
        </button>
      )}
    </article>
  );
}

/** Karte für dieselbe Aufgabe bei mehreren Hunden (Reiter „Beide“). */
export function GruppenKarte({ eintraege, onOeffnen }: { eintraege: AufgabeMitInfo[]; onOeffnen: (id: string) => void }) {
  const erledigenJetzt = useErledigen();
  if (eintraege.length === 1) return <AufgabeKarte e={eintraege[0]} mitHund onOeffnen={onOeffnen} />;
  const erste = eintraege[0];
  const schlimmster = eintraege.some((x) => x.status === 'ueberfaellig') ? 'ueberfaellig' : erste.status;
  return (
    <article className={`karte gruppe s-${schlimmster}`}>
      <div className="karte-kopf">
        <span className="karte-icon">{KATEGORIEN[erste.aufgabe.kategorie].icon}</span>
        <span className="karte-titel">{erste.aufgabe.titel}</span>
        {erste.aufgabe.kategorie !== 'gewicht' && (
          <button className="erledigt-btn breit" onClick={() => erledigenJetzt(eintraege)}>
            ✓ Beide
          </button>
        )}
      </div>
      {eintraege.map((e) => (
        <div className="gruppe-zeile" key={e.aufgabe.id}>
          <button className="karte-haupt" onClick={() => onOeffnen(e.aufgabe.id)}>
            <HundChip hund={e.hund} />
            <span className="karte-sub">
              <StatusPunkt status={e.status} /> <FaelligText e={e} />
            </span>
          </button>
          <button className="erledigt-btn klein" onClick={() => (e.aufgabe.kategorie === 'gewicht' ? onOeffnen(e.aufgabe.id) : erledigenJetzt([e]))} aria-label={`${e.aufgabe.titel} für ${e.hund.name} erledigt`}>
            ✓
          </button>
        </div>
      ))}
    </article>
  );
}
