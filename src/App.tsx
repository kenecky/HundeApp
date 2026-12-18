import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './components/ui';
import { useDaten } from './hooks';
import { AufgabeDetail } from './views/AufgabeDetail';
import { AufgabeForm } from './views/AufgabeForm';
import { Einstellungen } from './views/Einstellungen';
import { Kalender } from './views/Kalender';
import { KalenderExport } from './views/KalenderExport';
import { Pflegeplan } from './views/Pflegeplan';
import { Profil, ProfilUebersicht } from './views/Profil';
import { Uebersicht } from './views/Uebersicht';
import { VorlagenDialog } from './views/VorlagenDialog';

type Ansicht = 'uebersicht' | 'kalender' | 'plan' | 'profil' | 'einstellungen';

const BEIDE = 'beide';

function merken(key: string, wert: string) {
  try {
    localStorage.setItem(key, wert);
  } catch {
    /* privat / blockiert */
  }
}
function lesen(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const NAV: { key: Ansicht; label: string; icon: string }[] = [
  { key: 'uebersicht', label: 'Übersicht', icon: '🏠' },
  { key: 'kalender', label: 'Kalender', icon: '📅' },
  { key: 'plan', label: 'Pflegeplan', icon: '📋' },
  { key: 'profil', label: 'Profil', icon: '🐕' },
  { key: 'einstellungen', label: 'Mehr', icon: '⚙️' },
];

export default function App() {
  const daten = useDaten();
  const [auswahl, setAuswahl] = useState<string>(() => lesen('hundeapp.auswahl') ?? BEIDE);
  const [ansicht, setAnsicht] = useState<Ansicht>('uebersicht');
  // Dialoge liegen übereinander (wichtig für die Zurück-Taste)
  const [detailId, setDetailId] = useState<string | null>(null);
  const [bearbeiten, setBearbeiten] = useState(false);
  const [neuOffen, setNeuOffen] = useState(false);
  const [vorlagenOffen, setVorlagenOffen] = useState(false);
  const [exportOffen, setExportOffen] = useState(false);

  useEffect(() => merken('hundeapp.auswahl', auswahl), [auswahl]);

  const hunde = daten?.hunde ?? [];
  const beide = auswahl === BEIDE || !hunde.some((h) => h.id === auswahl);
  const aktuellerHund = beide ? undefined : hunde.find((h) => h.id === auswahl);
  const hundIds = beide ? hunde.map((h) => h.id) : [auswahl];

  const sichtbar = useMemo(
    () => (daten?.aufgaben ?? []).filter((a) => beide || a.hund.id === auswahl),
    [daten, beide, auswahl],
  );

  const vorhandeneTitel = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const a of daten?.aufgaben ?? []) {
      const s = m.get(a.hund.id) ?? new Set();
      s.add(a.aufgabe.titel.toLowerCase());
      m.set(a.hund.id, s);
    }
    return m;
  }, [daten]);

  if (!daten) return <div className="laden">🐾</div>;

  const ueberfaelligAnz = (id: string) => daten.aufgaben.filter((a) => (id === BEIDE || a.hund.id === id) && a.status === 'ueberfaellig').length;
  const offenesDetail = detailId ? daten.aufgaben.find((a) => a.aufgabe.id === detailId) : undefined;
  const oeffnen = (id: string) => {
    setBearbeiten(false);
    setDetailId(id);
  };
  const vorlagen = () => setVorlagenOffen(true);

  return (
    <div className="app" style={{ ['--akzent' as string]: aktuellerHund?.farbe ?? 'var(--primaer)' }}>
      <header className="kopf">
        <nav className="reiter" role="tablist" aria-label="Hund auswählen">
          {hunde.map((h) => (
            <button key={h.id} role="tab" aria-selected={auswahl === h.id} className={auswahl === h.id ? 'aktiv' : ''} style={{ ['--hund' as string]: h.farbe }} onClick={() => setAuswahl(h.id)}>
              <Avatar hund={h} groesse={26} />
              {h.name}
              {ueberfaelligAnz(h.id) > 0 && <span className="badge">{ueberfaelligAnz(h.id)}</span>}
            </button>
          ))}
          <button role="tab" aria-selected={beide} className={beide ? 'aktiv' : ''} onClick={() => setAuswahl(BEIDE)}>
            🐾 Beide
          </button>
        </nav>
      </header>

      <main className="inhalt">
        {ansicht === 'uebersicht' && <Uebersicht aufgaben={sichtbar} beide={beide} onOeffnen={oeffnen} onVorlagen={vorlagen} />}
        {ansicht === 'kalender' && <Kalender aufgaben={sichtbar} onOeffnen={oeffnen} />}
        {ansicht === 'plan' && (
          <Pflegeplan aufgaben={sichtbar} beide={beide} onOeffnen={oeffnen} onNeu={() => setNeuOffen(true)} onVorlagen={vorlagen} />
        )}
        {ansicht === 'profil' &&
          (aktuellerHund ? <Profil hund={aktuellerHund} aufgaben={daten.aufgaben} onOeffnen={oeffnen} /> : <ProfilUebersicht hunde={hunde} aufgaben={daten.aufgaben} onWaehlen={setAuswahl} />)}
        {ansicht === 'einstellungen' && <Einstellungen onKalenderExport={() => setExportOffen(true)} />}
      </main>

      <nav className="unten" aria-label="Hauptnavigation">
        {NAV.map((n) => (
          <button key={n.key} className={ansicht === n.key ? 'aktiv' : ''} aria-current={ansicht === n.key ? 'page' : undefined} onClick={() => setAnsicht(n.key)}>
            <span className="nav-icon">{n.icon}</span>
            {n.label}
          </button>
        ))}
      </nav>

      {offenesDetail && <AufgabeDetail e={offenesDetail} onClose={() => setDetailId(null)} onBearbeiten={() => setBearbeiten(true)} />}
      {offenesDetail && bearbeiten && (
        <AufgabeForm aufgabe={offenesDetail.aufgabe} hunde={hunde} vorauswahl={[]} hatVerlauf={offenesDetail.erledigt.length > 0} onClose={() => setBearbeiten(false)} />
      )}
      {neuOffen && <AufgabeForm hunde={hunde} vorauswahl={hundIds} hatVerlauf={false} onClose={() => setNeuOffen(false)} />}
      {exportOffen && <KalenderExport aufgaben={daten.aufgaben} hunde={hunde} vorauswahl={hundIds} onClose={() => setExportOffen(false)} />}
      {vorlagenOffen && <VorlagenDialog hunde={hunde} vorhandeneTitel={vorhandeneTitel} vorauswahl={hundIds} onClose={() => setVorlagenOffen(false)} />}
    </div>
  );
}
