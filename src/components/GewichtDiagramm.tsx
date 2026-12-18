import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { useRef, useState } from 'react';
import type { Gewicht } from '../types';

const kgText = (kg: number) => `${kg.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg`;

/** „Schöne“ Achsenschritte (0,5 / 1 / 2 / 5 kg …). */
function schritte(min: number, max: number, anzahl = 4): number[] {
  const roh = (max - min) / anzahl || 1;
  const pot = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * pot).find((s) => s >= roh) ?? roh;
  const res: number[] = [];
  for (let v = Math.floor(min / schritt) * schritt; v <= max + 1e-9; v += schritt) res.push(Math.round(v * 100) / 100);
  return res;
}

/**
 * Gewichtsverlauf eines Hundes als Liniendiagramm (eine Serie → keine Legende).
 * Antippen/Hovern zeigt den nächstgelegenen Messpunkt.
 */
export function GewichtDiagramm({ werte, farbe }: { werte: Gewicht[]; farbe: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [aktiv, setAktiv] = useState<number | null>(null);
  const daten = [...werte].sort((a, b) => a.datum.localeCompare(b.datum));
  if (daten.length === 0) return null;

  const B = 340;
  const H = 180;
  const rand = { l: 40, r: 56, o: 14, u: 26 };
  const pw = B - rand.l - rand.r;
  const ph = H - rand.o - rand.u;

  const t0 = parseISO(daten[0].datum);
  const spanne = Math.max(1, differenceInCalendarDays(parseISO(daten[daten.length - 1].datum), t0));
  const kgs = daten.map((d) => d.kg);
  let lo = Math.min(...kgs);
  let hi = Math.max(...kgs);
  if (hi - lo < 2) {
    const m = (hi + lo) / 2;
    lo = m - 1;
    hi = m + 1;
  }
  const ticks = schritte(lo, hi);
  const yMin = Math.min(lo, ticks[0]);
  const yMax = Math.max(hi, ticks[ticks.length - 1]);

  const x = (datum: string) => rand.l + (daten.length === 1 ? pw / 2 : (differenceInCalendarDays(parseISO(datum), t0) / spanne) * pw);
  const y = (kg: number) => rand.o + ph - ((kg - yMin) / (yMax - yMin)) * ph;
  const punkte = daten.map((d) => ({ d, px: x(d.datum), py: y(d.kg) }));
  const pfad = punkte.map((p, i) => `${i ? 'L' : 'M'}${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');
  const letzter = punkte[punkte.length - 1];
  const zeiger = aktiv !== null ? punkte[aktiv] : null;

  function naechster(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * B;
    let best = 0;
    punkte.forEach((p, i) => {
      if (Math.abs(p.px - sx) < Math.abs(punkte[best].px - sx)) best = i;
    });
    setAktiv(best);
  }

  // Monatsbeschriftung: erster und letzter Messpunkt
  const xLabels = daten.length > 1 ? [punkte[0], letzter] : [letzter];

  return (
    <figure className="diagramm">
      <figcaption className="dg-info" aria-live="polite">
        {zeiger ? (
          <>
            <strong>{kgText(zeiger.d.kg)}</strong> am {format(parseISO(zeiger.d.datum), 'd. MMM yyyy', { locale: de })}
          </>
        ) : (
          <span className="gedimmt">Punkt antippen für Details</span>
        )}
      </figcaption>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${B} ${H}`}
        role="img"
        aria-label={`Gewichtsverlauf: ${daten.length} Messungen, zuletzt ${kgText(letzter.d.kg)}`}
        onPointerMove={(e) => naechster(e.clientX)}
        onPointerDown={(e) => naechster(e.clientX)}
        onPointerLeave={() => setAktiv(null)}
      >
        {/* Raster + y-Achse */}
        {ticks.map((t) => (
          <g key={t}>
            <line className="dg-raster" x1={rand.l} x2={B - rand.r} y1={y(t)} y2={y(t)} />
            <text className="dg-achse" x={rand.l - 6} y={y(t)} dy="0.32em" textAnchor="end">
              {t.toLocaleString('de-DE')}
            </text>
          </g>
        ))}
        {xLabels.map((p, i) => (
          <text key={i} className="dg-achse" x={p.px} y={H - 6} textAnchor={xLabels.length > 1 ? (i ? 'end' : 'start') : 'middle'}>
            {format(parseISO(p.d.datum), 'MMM yy', { locale: de })}
          </text>
        ))}

        {/* Linie + Punkte */}
        <path d={pfad} fill="none" stroke={farbe} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {punkte.map((p, i) => (
          <circle key={p.d.id} cx={p.px} cy={p.py} r={i === punkte.length - 1 ? 5 : 4} fill={farbe} className="dg-punkt" />
        ))}

        {/* Direktbeschriftung: nur letzter Wert */}
        <text className="dg-wert" x={letzter.px + 9} y={letzter.py} dy="0.32em">
          {kgText(letzter.d.kg)}
        </text>

        {/* Crosshair */}
        {zeiger && (
          <g pointerEvents="none">
            <line className="dg-zeiger" x1={zeiger.px} x2={zeiger.px} y1={rand.o} y2={rand.o + ph} />
            <circle cx={zeiger.px} cy={zeiger.py} r={6} fill={farbe} className="dg-punkt" />
          </g>
        )}
      </svg>
    </figure>
  );
}

export { kgText };
