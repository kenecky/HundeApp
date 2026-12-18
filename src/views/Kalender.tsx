import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { de } from 'date-fns/locale';
import { useMemo, useState } from 'react';
import { AufgabeKarte } from '../components/AufgabeKarte';
import { HundChip } from '../components/ui';
import { useHeute, type AufgabeMitInfo } from '../hooks';
import { termineImZeitraum, toISODate } from '../schedule';
import { KATEGORIEN } from '../vorlagen';

interface TagEintrag {
  e: AufgabeMitInfo;
  art: 'faellig' | 'geplant' | 'erledigt';
  notiz?: string;
}

const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function Kalender({ aufgaben, onOeffnen }: { aufgaben: AufgabeMitInfo[]; onOeffnen: (id: string) => void }) {
  const heute = useHeute();
  const [monat, setMonat] = useState(() => startOfMonth(parseISO(heute)));
  const [gewaehlt, setGewaehlt] = useState(heute);

  const tage = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(monat, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(monat), { weekStartsOn: 1 }) }),
    [monat],
  );
  const von = toISODate(tage[0]);
  const bis = toISODate(tage[tage.length - 1]);

  // Datum → Einträge
  const proTag = useMemo(() => {
    const m = new Map<string, TagEintrag[]>();
    const add = (d: string, t: TagEintrag) => m.set(d, [...(m.get(d) ?? []), t]);
    for (const e of aufgaben) {
      for (const x of e.erledigt) if (x.datum >= von && x.datum <= bis) add(x.datum, { e, art: 'erledigt', notiz: x.produkt });
      termineImZeitraum(e.aufgabe, e.letzte?.datum, von, bis, heute).forEach((d) =>
        add(d, { e, art: d === e.faellig ? 'faellig' : 'geplant' }),
      );
    }
    return m;
  }, [aufgaben, von, bis, heute]);

  const auswahl = proTag.get(gewaehlt) ?? [];

  return (
    <div className="liste">
      <div className="kal-kopf">
        <button className="icon-btn" onClick={() => setMonat(addMonths(monat, -1))} aria-label="Vorheriger Monat">
          ‹
        </button>
        <h2>{format(monat, 'LLLL yyyy', { locale: de })}</h2>
        <button className="icon-btn" onClick={() => setMonat(addMonths(monat, 1))} aria-label="Nächster Monat">
          ›
        </button>
      </div>
      {!isSameMonth(monat, parseISO(heute)) && (
        <button
          className="btn klein heute-btn"
          onClick={() => {
            setMonat(startOfMonth(parseISO(heute)));
            setGewaehlt(heute);
          }}
        >
          Heute
        </button>
      )}

      <div className="kal-raster" role="grid">
        {WOCHENTAGE.map((w) => (
          <div key={w} className="kal-wt">
            {w}
          </div>
        ))}
        {tage.map((t) => {
          const d = toISODate(t);
          const eintraege = proTag.get(d) ?? [];
          const offen = eintraege.filter((x) => x.art !== 'erledigt');
          const ueber = offen.some((x) => x.art === 'faellig' && x.e.status === 'ueberfaellig');
          const klassen = [
            'kal-tag',
            !isSameMonth(t, monat) && 'fremd',
            d === heute && 'heute',
            d === gewaehlt && 'gewaehlt',
            ueber && 'ueber',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button key={d} className={klassen} onClick={() => setGewaehlt(d)} aria-label={`${format(t, 'd. MMMM', { locale: de })}, ${offen.length} Termine`}>
              <span className="kal-zahl">{t.getDate()}</span>
              <span className="kal-punkte">
                {offen.slice(0, 4).map((x, i) => (
                  <span key={i} className={`kal-punkt ${x.art}`} style={{ background: x.e.hund.farbe }} />
                ))}
                {eintraege.some((x) => x.art === 'erledigt') && <span className="kal-haken">✓</span>}
              </span>
            </button>
          );
        })}
      </div>

      <section className="abschnitt">
        <h3>{format(parseISO(gewaehlt), 'EEEE, d. MMMM', { locale: de })}</h3>
        {auswahl.length === 0 && <p className="gedimmt">Keine Termine.</p>}
        {auswahl
          .filter((x) => x.art === 'faellig')
          .map((x) => (
            <AufgabeKarte key={x.e.aufgabe.id} e={x.e} mitHund onOeffnen={onOeffnen} />
          ))}
        {auswahl
          .filter((x) => x.art !== 'faellig')
          .map((x, i) => (
            <button key={i} className={`kal-zeile ${x.art}`} onClick={() => onOeffnen(x.e.aufgabe.id)}>
              <span className="karte-icon">{KATEGORIEN[x.e.aufgabe.kategorie].icon}</span>
              <span className="kal-zeile-text">
                <span>
                  {x.e.aufgabe.titel} <HundChip hund={x.e.hund} />
                </span>
                <span className="gedimmt klein-text">
                  {x.art === 'erledigt' ? `✓ erledigt${x.notiz ? ` · ${x.notiz}` : ''}` : 'voraussichtlich'}
                </span>
              </span>
            </button>
          ))}
      </section>
      <p className="gedimmt klein-text">
        Spätere Termine sind vorausberechnet und verschieben sich, wenn etwas früher oder später erledigt wird.
      </p>
    </div>
  );
}
