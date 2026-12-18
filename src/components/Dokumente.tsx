import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { db, dokumentLoeschen, dokumentSpeichern, neu } from '../db';
import { datumText, heute } from '../schedule';
import type { Dokument, DokumentTyp } from '../types';
import { Feld, Sheet, useToast } from './ui';

export const DOKUMENT_TYPEN: Record<DokumentTyp, { name: string; icon: string }> = {
  impfpass: { name: 'Impfpass', icon: '💉' },
  befund: { name: 'Befund', icon: '🩺' },
  rechnung: { name: 'Rechnung', icon: '🧾' },
  foto: { name: 'Foto', icon: '📷' },
  sonstiges: { name: 'Sonstiges', icon: '📄' },
};

const MAX_BYTES = 15 * 1024 * 1024;

const groesseText = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

async function bildVerkleinern(datei: File, max: number, qualitaet: number): Promise<Blob> {
  const bild = await createImageBitmap(datei);
  const f = Math.min(1, max / Math.max(bild.width, bild.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bild.width * f);
  canvas.height = Math.round(bild.height * f);
  canvas.getContext('2d')!.drawImage(bild, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht verarbeitet werden'))), 'image/jpeg', qualitaet));
}

const alsDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(b);
  });

/** Datei → Dokument-Daten. Fotos werden auf max. 2000 px verkleinert (Impfpass bleibt lesbar). */
async function dateiVerarbeiten(datei: File): Promise<Pick<Dokument, 'mime' | 'groesse' | 'daten' | 'vorschau'>> {
  if (datei.type.startsWith('image/')) {
    const gross = await bildVerkleinern(datei, 2000, 0.85);
    const klein = await bildVerkleinern(datei, 240, 0.7);
    return { mime: 'image/jpeg', groesse: gross.size, daten: await gross.arrayBuffer(), vorschau: await alsDataUrl(klein) };
  }
  if (datei.size > MAX_BYTES) throw new Error(`Datei ist zu groß (max. ${groesseText(MAX_BYTES)})`);
  return { mime: datei.type || 'application/octet-stream', groesse: datei.size, daten: await datei.arrayBuffer() };
}

function typVorschlag(name: string, kategorie?: string): DokumentTyp {
  const n = name.toLowerCase();
  if (kategorie === 'impfung' || n.includes('impf')) return 'impfpass';
  if (n.includes('rechnung')) return 'rechnung';
  if (n.includes('befund') || n.includes('labor') || n.includes('röntgen')) return 'befund';
  return 'foto';
}

/** Liste der Dokumente eines Hundes (optional nur einer Aufgabe) mit Hinzufügen und Ansicht. */
export function Dokumente({ hundId, aufgabeId, kategorie, titel = 'Fotos & Dokumente' }: { hundId: string; aufgabeId?: string; kategorie?: string; titel?: string }) {
  const toast = useToast();
  const eingabe = useRef<HTMLInputElement>(null);
  const [neuesDok, setNeuesDok] = useState<Dokument | null>(null);
  const [offen, setOffen] = useState<Dokument | null>(null);
  const [laedt, setLaedt] = useState(false);

  const docs = useLiveQuery(async () => {
    const alle = await db.dokumente.where('hundId').equals(hundId).toArray();
    return alle.filter((d) => !d.geloescht && (!aufgabeId || d.aufgabeId === aufgabeId)).sort((a, b) => b.datum.localeCompare(a.datum));
  }, [hundId, aufgabeId]);

  async function dateiGewaehlt(datei: File) {
    setLaedt(true);
    try {
      const inhalt = await dateiVerarbeiten(datei);
      const name = datei.name.replace(/\.[^.]+$/, '');
      setNeuesDok(
        neu({
          hundId,
          aufgabeId,
          titel: /^(IMG|PXL|DSC|Screenshot|image)[-_ ]?\d/i.test(name) ? '' : name,
          typ: typVorschlag(name, kategorie),
          datum: heute(),
          ...inhalt,
        }) as Dokument,
      );
    } catch (e) {
      toast({ text: (e as Error).message });
    } finally {
      setLaedt(false);
    }
  }

  return (
    <section className="block">
      <h3>📎 {titel}</h3>
      {docs && docs.length === 0 && <p className="gedimmt">Noch nichts gespeichert – z. B. Impfpass-Seiten, Befunde oder Rechnungen.</p>}
      {docs && docs.length > 0 && (
        <div className="dok-raster">
          {docs.map((d) => (
            <button key={d.id} className="dok-kachel" onClick={() => setOffen(d)}>
              {d.vorschau ? <img src={d.vorschau} alt="" /> : <span className="dok-icon">{d.mime === 'application/pdf' ? '📕' : DOKUMENT_TYPEN[d.typ].icon}</span>}
              <span className="dok-titel">{d.titel || DOKUMENT_TYPEN[d.typ].name}</span>
              <span className="dok-sub">{datumText(d.datum)}</span>
            </button>
          ))}
        </div>
      )}
      <button className="btn" onClick={() => eingabe.current?.click()} disabled={laedt}>
        {laedt ? 'Wird verarbeitet …' : '+ Foto oder PDF hinzufügen'}
      </button>
      <input
        ref={eingabe}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) dateiGewaehlt(f);
          e.target.value = '';
        }}
      />
      {neuesDok && (
        <DokumentBearbeiten
          dok={neuesDok}
          neu
          onClose={() => setNeuesDok(null)}
          onGespeichert={() => {
            setNeuesDok(null);
            toast({ text: 'Dokument gespeichert' });
          }}
        />
      )}
      {offen && <DokumentAnsicht dok={offen} onClose={() => setOffen(null)} />}
    </section>
  );
}

function DokumentBearbeiten({ dok, neu: istNeu, onClose, onGespeichert }: { dok: Dokument; neu?: boolean; onClose: () => void; onGespeichert: () => void }) {
  const [titel, setTitel] = useState(dok.titel);
  const [typ, setTyp] = useState<DokumentTyp>(dok.typ);
  const [datum, setDatum] = useState(dok.datum);
  const vorschau = useObjektUrl(dok);

  return (
    <Sheet
      titel={istNeu ? 'Dokument speichern' : 'Dokument bearbeiten'}
      onClose={onClose}
      aktionen={
        <button
          className="btn primaer klein"
          onClick={async () => {
            await dokumentSpeichern({ ...dok, titel: titel.trim(), typ, datum });
            onGespeichert();
          }}
        >
          Speichern
        </button>
      }
    >
      {dok.mime.startsWith('image/') && vorschau && <img className="dok-vorschau" src={vorschau} alt="" />}
      {dok.mime === 'application/pdf' && <p className="notiz">📕 PDF · {groesseText(dok.groesse)}</p>}
      <div className="form-raster">
        <Feld label="Art">
          <select value={typ} onChange={(e) => setTyp(e.target.value as DokumentTyp)}>
            {(Object.keys(DOKUMENT_TYPEN) as DokumentTyp[]).map((t) => (
              <option key={t} value={t}>
                {DOKUMENT_TYPEN[t].icon} {DOKUMENT_TYPEN[t].name}
              </option>
            ))}
          </select>
        </Feld>
        <Feld label="Titel">
          <input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder={`z. B. ${DOKUMENT_TYPEN[typ].name} ${new Date().getFullYear()}`} />
        </Feld>
        <Feld label="Datum">
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value || heute())} />
        </Feld>
      </div>
    </Sheet>
  );
}

function useObjektUrl(dok: Dokument): string | null {
  const url = useMemo(() => (dok.daten.byteLength ? URL.createObjectURL(new Blob([dok.daten], { type: dok.mime })) : null), [dok]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

function DokumentAnsicht({ dok, onClose }: { dok: Dokument; onClose: () => void }) {
  const toast = useToast();
  const url = useObjektUrl(dok);
  const [bearbeiten, setBearbeiten] = useState(false);
  const bild = dok.mime.startsWith('image/');

  async function teilen() {
    const datei = new File([dok.daten], `${dok.titel || DOKUMENT_TYPEN[dok.typ].name}.${bild ? 'jpg' : 'pdf'}`, { type: dok.mime });
    if (navigator.canShare?.({ files: [datei] })) await navigator.share({ files: [datei] }).catch(() => {});
    else if (url) window.open(url, '_blank');
  }

  return (
    <Sheet
      titel={dok.titel || DOKUMENT_TYPEN[dok.typ].name}
      onClose={onClose}
      aktionen={
        <button className="btn klein" onClick={() => setBearbeiten(true)}>
          Bearbeiten
        </button>
      }
    >
      <p className="gedimmt">
        {DOKUMENT_TYPEN[dok.typ].icon} {DOKUMENT_TYPEN[dok.typ].name} · {datumText(dok.datum)} · {groesseText(dok.groesse)}
      </p>
      {bild && url && <img className="dok-vorschau gross" src={url} alt={dok.titel} />}
      {!bild && url && (
        <a className="btn primaer voll" href={url} target="_blank" rel="noopener">
          📕 PDF öffnen
        </a>
      )}
      <div className="knopf-reihe">
        <button className="btn" onClick={teilen}>
          Teilen
        </button>
        <button
          className="btn gefahr"
          onClick={async () => {
            if (!confirm('Dokument löschen?')) return;
            await dokumentLoeschen(dok.id);
            toast({ text: 'Dokument gelöscht' });
            onClose();
          }}
        >
          Löschen
        </button>
      </div>
      {bearbeiten && <DokumentBearbeiten dok={dok} onClose={() => setBearbeiten(false)} onGespeichert={onClose} />}
    </Sheet>
  );
}
