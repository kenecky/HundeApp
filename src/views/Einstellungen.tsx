import { useEffect, useRef, useState } from 'react';
import { ausschalten, einschalten, statusLesen, testen, vorlaufSetzen, type BenachrichtigungsStatus } from '../benachrichtigung';
import { backupEinspielen, backupErstellen } from '../db';
import { dateiTeilen } from '../teilen';
import { Feld, useToast } from '../components/ui';

const LETZTES_BACKUP = 'hundeapp.letztesBackup';

export function letztesBackup(): string | null {
  try {
    return localStorage.getItem(LETZTES_BACKUP);
  } catch {
    return null;
  }
}

export function Einstellungen({ onKalenderExport }: { onKalenderExport: () => void }) {
  const toast = useToast();
  const datei = useRef<HTMLInputElement>(null);
  const [dauerhaft, setDauerhaft] = useState<boolean | null>(null);
  const [backupAm, setBackupAm] = useState(letztesBackup());

  const [bn, setBn] = useState<BenachrichtigungsStatus | null>(null);
  const bnAn = !!bn && bn.aktiv && bn.erlaubnis === 'granted';
  const bnLaden = () =>
    statusLesen()
      .then(setBn)
      .catch(() =>
        setBn({ unterstuetzt: 'Notification' in window, erlaubnis: 'default', aktiv: false, hintergrund: 'nicht unterstützt', installiert: false, vorlauf: 0 }),
      );

  useEffect(() => {
    navigator.storage?.persisted?.().then(setDauerhaft);
    bnLaden();
  }, []);

  async function bnUmschalten(an: boolean) {
    if (bn) setBn({ ...bn, aktiv: an, erlaubnis: an ? 'granted' : bn.erlaubnis }); // sofort umschalten, danach echten Status laden
    if (an) toast({ text: await einschalten() });
    else {
      await ausschalten();
      toast({ text: 'Erinnerungen ausgeschaltet' });
    }
    bnLaden();
  }

  async function exportieren() {
    const b = await backupErstellen();
    const name = `hundeapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const r = await dateiTeilen(JSON.stringify(b, null, 2), name, 'application/json', 'HundeApp-Sicherung');
    if (r === 'abgebrochen') return;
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
        <h3>🔔 Erinnerungen</h3>
        {!bn && <p className="gedimmt" style={{ minHeight: 160 }}>Wird geladen …</p>}
        {bn && !bn.unterstuetzt ? (
          <p className="gedimmt">Benachrichtigungen funktionieren nur über die https-Adresse der App.</p>
        ) : (
          bn && (
            <>
              <label className="schalter">
                <input type="checkbox" checked={bnAn} onChange={(x) => bnUmschalten(x.target.checked)} />
                Benachrichtigung bei fälligen Aufgaben
              </label>
              {bnAn && (
                <>
                  <Feld label="Benachrichtigen">
                    <select
                      value={bn.vorlauf}
                      onChange={async (x) => {
                        await vorlaufSetzen(Number(x.target.value));
                        bnLaden();
                      }}
                    >
                      <option value={0}>am Fälligkeitstag</option>
                      <option value={1}>1 Tag vorher</option>
                      <option value={3}>3 Tage vorher</option>
                      <option value={7}>1 Woche vorher</option>
                    </select>
                  </Feld>
                  <p className="klein-text">
                    Prüfung im Hintergrund:{' '}
                    <strong>
                      {bn.hintergrund === 'aktiv'
                        ? '✅ aktiv'
                        : bn.hintergrund === 'nicht unterstützt'
                          ? 'von diesem Browser nicht unterstützt'
                          : bn.installiert
                            ? 'von Chrome noch nicht freigegeben'
                            : 'erst nach Installation der App möglich'}
                    </strong>
                  </p>
                  <button className="btn" onClick={async () => toast({ text: await testen() })}>
                    Test-Benachrichtigung
                  </button>
                </>
              )}
              <p className="gedimmt klein-text">
                Ohne Server entscheidet Chrome, wann geprüft wird (etwa 1× täglich, nur zwischen 7 und 21 Uhr, höchstens eine
                Nachricht pro Tag). Damit es zuverlässig klappt: App installieren und in den Android-Einstellungen bei Chrome den
                Akku auf „Nicht eingeschränkt“ stellen. Zusätzlich sicher: Termine in den Kalender exportieren.
              </p>
            </>
          )
        )}
      </section>

      <section className="block">
        <h3>📅 Kalender</h3>
        <p className="gedimmt">Termine als .ics-Datei in den Samsung-Kalender übernehmen – mit Erinnerung am Vortag.</p>
        <button className="btn primaer" onClick={onKalenderExport}>
          In den Kalender exportieren
        </button>
      </section>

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
          <li>Gewichtsverlauf mit Diagramm</li>
          <li>Medikamente mit Dosierung</li>
          <li>Fotos und Dokumente (z. B. Impfpass)</li>
          <li>Gemeinsame Nutzung über eine Online-Datenbank</li>
        </ul>
        <p className="gedimmt klein-text">Version {__APP_VERSION__}</p>
      </section>
    </div>
  );
}
