import { AufgabeKarte } from '../components/AufgabeKarte';
import { Leer } from '../components/ui';
import { sortiereNachFaelligkeit, type AufgabeMitInfo } from '../hooks';
import type { Kategorie } from '../types';
import { KATEGORIEN } from '../vorlagen';

export function Pflegeplan({
  aufgaben,
  beide,
  onOeffnen,
  onNeu,
  onVorlagen,
}: {
  aufgaben: AufgabeMitInfo[];
  beide: boolean;
  onOeffnen: (id: string) => void;
  onNeu: () => void;
  onVorlagen: () => void;
}) {
  const kategorien = (Object.keys(KATEGORIEN) as Kategorie[])
    .map((k) => ({
      k,
      liste: aufgaben.filter((e) => e.aufgabe.kategorie === k).sort(sortiereNachFaelligkeit),
    }))
    .filter((x) => x.liste.length > 0);

  return (
    <div className="liste">
      <div className="knopf-reihe">
        <button className="btn primaer" onClick={onNeu}>
          + Aufgabe
        </button>
        <button className="btn" onClick={onVorlagen}>
          Aus Vorlagen
        </button>
      </div>
      {kategorien.length === 0 && <Leer icon="📋" text="Noch keine Aufgaben. Starte am einfachsten mit den Vorlagen." />}
      {kategorien.map(({ k, liste }) => (
        <section key={k} className="abschnitt">
          <h3>
            {KATEGORIEN[k].icon} {KATEGORIEN[k].name}
          </h3>
          {liste.map((e) => (
            <AufgabeKarte key={e.aufgabe.id} e={e} mitHund={beide} onOeffnen={onOeffnen} />
          ))}
        </section>
      ))}
    </div>
  );
}
