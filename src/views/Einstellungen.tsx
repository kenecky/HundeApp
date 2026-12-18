import { useEffect, useRef, useState } from 'react';
import { backupEinspielen, backupErstellen } from '../db';
import { useToast } from '../components/ui';

const LETZTES_BACKUP = 'hundeapp.letztesBackup';

export function letztesBackup(): string | null {
  try {
    return localStorage.getItem(LETZTES_BACKUP);
  } catch {
    return null;
  }
}

export function Einstellungen() {
  const toast = useToast();
  const datei = useRef<HTMLInputElement>(null);
  const [dauerhaft, setDauerhaft] = useState<boolean | null>(null);
  const [backupAm, setBackupAm] = useState(letztesBackup());

  useEffect(() => {
    navigator.storage?.persisted?.().then(setDauerhaft);
  }, []);

  async function exportieren() {
    const b = await backupErstellen();
    const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
    const name = `hundeapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    // Auf Android: Teilen-Dialog (Drive, WhatsApp, E-Mail …), sonst Download
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'HundeApp-Sicherung' });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        throw e;
      }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    }
    const jetzt = new Date().toISOString();
    try {
      localStorage.setItem(LETZTES_BACKUP, jetzt);
    } catch {
      /* egal */
    }
    setBackupAm(jetzt);
  }

  async function importieren(f: File) {
    try {
      const r = await backupEinspielen(JSON.parse(await f.text()));
      toast({ text: `Sicherung eingespielt: ${r.neu} neu, ${r.aktualisiert} aktualisiert` });
    } catch (e) {
      toast({ text: (e as Error).message || 'Datei konnte nicht gelesen werden' });
    }
  }

  async function dauerhaftAnfordern() {
    const ok = await navigator.storage?.persist?.();
    setDauerhaft(!!ok);
    toast({ text: ok ? 'Speicher ist jetzt geschützt' : 'Nicht erlaubt – App zuerst installieren' });
  }

  return (
    <div className="liste">
      <section className="block">
        <h3>💾 Sicherung</h3>
        <p className="gedimmt">
          Die Daten liegen nur auf diesem Handy. Mach regelmäßig eine Sicherung, z. B. in Google Drive. Über die Datei kannst du die
          Daten auch auf ein anderes Handy übertragen.
        </p>
        <p>
          Letzte Sicherung: <strong>{backupAm ? new Date(backupAm).toLocaleDateString('de-DE') : 'noch nie'}</strong>
        </p>
        <div className="knopf-reihe">
          <button className="btn primaer" onClick={exportieren}>
            Sicherung erstellen
          </button>
          <button className="btn" onClick={() => datei.current?.click()}>
            Sicherung einspielen
          </button>
        </div>
        <input
          ref={datei}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(x) => {
            const f = x.target.files?.[0];
            if (f) importieren(f);
            x.target.value = '';
          }}
        />
        <p className="gedimmt klein-text">Beim Einspielen wird zusammengeführt: Nichts wird gelöscht, neuere Änderungen gewinnen.</p>
      </section>

      <section className="block">
        <h3>🔒 Speicher schützen</h3>
        <p className="gedimmt">Verhindert, dass Android die Daten bei Speicherknappheit automatisch löscht.</p>
        {dauerhaft ? (
          <p>✅ Speicher ist geschützt.</p>
        ) : (
          <button className="btn" onClick={dauerhaftAnfordern}>
            Speicher schützen
          </button>
        )}
      </section>

      <section className="block">
        <h3>📱 Als App installieren</h3>
        <p className="gedimmt">In Chrome: Menü ⋮ → „Zum Startbildschirm hinzufügen“ bzw. „App installieren“.</p>
      </section>

      <section className="block">
        <h3>Demnächst</h3>
        <ul className="gedimmt">
          <li>Kalenderansicht</li>
          <li>Export in den Kalender (.ics)</li>
          <li>Benachrichtigungen</li>
          <li>Gemeinsame Nutzung über eine Online-Datenbank</li>
        </ul>
        <p className="gedimmt klein-text">Version {__APP_VERSION__}</p>
      </section>
    </div>
  );
}
