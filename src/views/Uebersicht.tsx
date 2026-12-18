import { AufgabeKarte, GruppenKarte } from '../components/AufgabeKarte';
import { Leer } from '../components/ui';
import { sortiereNachFaelligkeit, type AufgabeMitInfo } from '../hooks';

const ABSCHNITTE = [
  { key: 'ueber', titel: 'Überfällig', pruef: (t: number) => t < 0 },
  { key: 'woche', titel: 'Diese Woche', pruef: (t: number) => t >= 0 && t <= 7 },
  { key: 'bald', titel: 'Nächste 30 Tage', pruef: (t: number) => t > 7 && t <= 30 },
];

/** Gleiche Aufgaben (Titel) mehrerer Hunde zusammenfassen. */
export function gruppieren(liste: AufgabeMitInfo[]): AufgabeMitInfo[][] {
  const map = new Map<string, AufgabeMitInfo[]>();
  for (const e of liste) {
    const key = e.aufgabe.titel.trim().toLowerCase();
    map.set(key, [...(map.get(key) ?? []), e]);
  }
  return [...map.values()];
}

export function Uebersicht({
  aufgaben,
  beide,
  onOeffnen,
  onVorlagen,
}: {
  aufgaben: AufgabeMitInfo[];
  beide: boolean;
  onOeffnen: (id: string) => void;
  onVorlagen: () => void;
}) {
  if (aufgaben.length === 0) {
    return (
      <Leer icon="🐾" text="Noch keine Aufgaben angelegt.">
        <button className="btn primaer" onClick={onVorlagen}>
          Aus Vorlagen anlegen
        </button>
      </Leer>
    );
  }

  const offen = aufgaben.filter((e) => e.tage !== null && e.status !== 'pausiert').sort(sortiereNachFaelligkeit);

  // Einheiten: im Reiter „Beide“ Gruppen, sonst einzelne Aufgaben
  const einheiten: AufgabeMitInfo[][] = beide ? gruppieren(offen) : offen.map((e) => [e]);

  const abschnitte = ABSCHNITTE.map((a) => ({
    ...a,
    einheiten: einheiten.filter((g) => a.pruef(Math.min(...g.map((e) => e.tage!)))),
  }));
  const naechste = offen.find((e) => e.tage! > 30);

  return (
    <div className="liste">
      {abschnitte.every((a) => a.einheiten.length === 0) && (
        <Leer icon="✅" text="Alles erledigt – in den nächsten 30 Tagen steht nichts an.">
          {naechste && (
            <p className="gedimmt">
              Als Nächstes: {naechste.aufgabe.titel} ({naechste.hund.name})
            </p>
          )}
        </Leer>
      )}
      {abschnitte.map(
        (a) =>
          a.einheiten.length > 0 && (
            <section key={a.key} className={`abschnitt a-${a.key}`}>
              <h3>
                {a.titel} <span className="anzahl">{a.einheiten.reduce((n, g) => n + g.length, 0)}</span>
              </h3>
              {a.einheiten.map((g) =>
                beide ? (
                  <GruppenKarte key={g[0].aufgabe.id} eintraege={g} onOeffnen={onOeffnen} />
                ) : (
                  <AufgabeKarte key={g[0].aufgabe.id} e={g[0]} onOeffnen={onOeffnen} />
                ),
              )}
            </section>
          ),
      )}
    </div>
  );
}
