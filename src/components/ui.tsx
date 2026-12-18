import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Hund, Status } from '../types';

// ---------- Hunde-Chip / Avatar ----------

export function Avatar({ hund, groesse = 28 }: { hund: Hund; groesse?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: groesse, height: groesse, background: hund.farbe, fontSize: groesse * 0.45 }}
      aria-hidden
    >
      {hund.foto ? <img src={hund.foto} alt="" /> : hund.name.slice(0, 1)}
    </span>
  );
}

export function HundChip({ hund }: { hund: Hund }) {
  return (
    <span className="hund-chip" style={{ ['--hund' as string]: hund.farbe }}>
      {hund.name}
    </span>
  );
}

const STATUS_TEXT: Record<Status, string> = {
  ueberfaellig: 'Überfällig',
  bald: 'Bald fällig',
  ok: 'Im Plan',
  pausiert: 'Pausiert',
  abgeschlossen: 'Erledigt',
  inaktiv: 'Inaktiv',
};

export function StatusPunkt({ status }: { status: Status }) {
  return <span className={`status-punkt s-${status}`} title={STATUS_TEXT[status]} aria-label={STATUS_TEXT[status]} />;
}

// ---------- Sheet (Vollbild-Dialog von unten) mit Zurück-Taste ----------

const sheetStapel: { close: () => void }[] = [];
let popIgnorieren = 0;
let zurueckAktiv = false;
function zurueckInit() {
  if (zurueckAktiv) return;
  zurueckAktiv = true;
  window.addEventListener('popstate', () => {
    if (popIgnorieren > 0) {
      popIgnorieren--;
      return;
    }
    sheetStapel.pop()?.close();
  });
}

export function Sheet({ titel, onClose, children, aktionen }: { titel: string; onClose: () => void; children: ReactNode; aktionen?: ReactNode }) {
  // Android-Zurück-Taste schließt das oberste Sheet
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    zurueckInit();
    const eintrag = { close: () => closeRef.current() };
    history.pushState({ sheet: true }, '');
    sheetStapel.push(eintrag);
    return () => {
      const i = sheetStapel.indexOf(eintrag);
      if (i >= 0) {
        // per ✕ / Speichern geschlossen → History-Eintrag wieder entfernen
        sheetStapel.splice(i, 1);
        popIgnorieren++;
        history.back();
      }
    };
  }, []);

  return (
    <div className="sheet-hintergrund" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={titel} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-kopf">
          <button className="icon-btn" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
          <h2>{titel}</h2>
          <div className="sheet-aktionen">{aktionen}</div>
        </header>
        <div className="sheet-inhalt">{children}</div>
      </div>
    </div>
  );
}

// ---------- Toast mit optionaler Rückgängig-Aktion ----------

interface ToastDaten {
  text: string;
  aktion?: { label: string; onClick: () => void };
}

const ToastCtx = createContext<(t: ToastDaten) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastDaten | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const zeigen = useCallback((t: ToastDaten) => {
    clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={zeigen}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.aktion && (
            <button
              onClick={() => {
                toast.aktion!.onClick();
                setToast(null);
              }}
            >
              {toast.aktion.label}
            </button>
          )}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// ---------- Formular-Hilfen ----------

export function Feld({ label, children, hinweis }: { label: string; children: ReactNode; hinweis?: string }) {
  return (
    <label className="feld">
      <span className="feld-label">{label}</span>
      {children}
      {hinweis && <span className="feld-hinweis">{hinweis}</span>}
    </label>
  );
}

export function Leer({ icon, text, children }: { icon: string; text: string; children?: ReactNode }) {
  return (
    <div className="leer">
      <div className="leer-icon">{icon}</div>
      <p>{text}</p>
      {children}
    </div>
  );
}
