import type { Kategorie, Rhythmus } from './types';

export const KATEGORIEN: Record<Kategorie, { name: string; icon: string }> = {
  impfung: { name: 'Impfung', icon: '💉' },
  parasiten: { name: 'Parasitenschutz', icon: '🪲' },
  tierarzt: { name: 'Tierarzt', icon: '🩺' },
  medikament: { name: 'Medikament', icon: '💊' },
  zaehne: { name: 'Zähne', icon: '🦷' },
  pflege: { name: 'Pflege', icon: '✂️' },
  gewicht: { name: 'Gewicht', icon: '⚖️' },
  organisatorisch: { name: 'Organisatorisch', icon: '📋' },
};

export interface Vorlage {
  key: string;
  kategorie: Kategorie;
  titel: string;
  rhythmus: Rhythmus;
  vorlaufTage: number;
  standard: boolean; // vorausgewählt
  hinweis?: string;
}

export const VORLAGEN: Vorlage[] = [
  { key: 'shp', kategorie: 'impfung', titel: 'Impfung Staupe/Parvo/HCC', rhythmus: { typ: 'intervall', wert: 3, einheit: 'jahre' }, vorlaufTage: 30, standard: true, hinweis: 'Grundimmunisierung abgeschlossen → meist alle 3 Jahre' },
  { key: 'lepto', kategorie: 'impfung', titel: 'Impfung Leptospirose', rhythmus: { typ: 'intervall', wert: 1, einheit: 'jahre' }, vorlaufTage: 30, standard: true },
  { key: 'tollwut', kategorie: 'impfung', titel: 'Impfung Tollwut', rhythmus: { typ: 'intervall', wert: 3, einheit: 'jahre' }, vorlaufTage: 30, standard: true, hinweis: 'Laufzeit laut Impfpass prüfen (1–3 Jahre)' },
  { key: 'zwingerhusten', kategorie: 'impfung', titel: 'Impfung Zwingerhusten', rhythmus: { typ: 'intervall', wert: 1, einheit: 'jahre' }, vorlaufTage: 30, standard: false },
  { key: 'wurmkur', kategorie: 'parasiten', titel: 'Wurmkur / Kotprobe', rhythmus: { typ: 'intervall', wert: 3, einheit: 'monate' }, vorlaufTage: 7, standard: true },
  { key: 'zecken', kategorie: 'parasiten', titel: 'Zeckenschutz', rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen', saison: { vonMonat: 3, bisMonat: 10 } }, vorlaufTage: 3, standard: true, hinweis: 'Intervall an das Mittel anpassen (Tablette oft 12 Wochen)' },
  { key: 'floh', kategorie: 'parasiten', titel: 'Flohschutz', rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen' }, vorlaufTage: 3, standard: false, hinweis: 'Weglassen, wenn das Zeckenmittel auch gegen Flöhe wirkt' },
  { key: 'checkup', kategorie: 'tierarzt', titel: 'Tierarzt-Check-up', rhythmus: { typ: 'intervall', wert: 1, einheit: 'jahre' }, vorlaufTage: 14, standard: true },
  { key: 'krallen', kategorie: 'pflege', titel: 'Krallen schneiden', rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen' }, vorlaufTage: 3, standard: true },
  { key: 'ohren', kategorie: 'pflege', titel: 'Ohren kontrollieren/reinigen', rhythmus: { typ: 'intervall', wert: 2, einheit: 'wochen' }, vorlaufTage: 2, standard: true },
  { key: 'fell', kategorie: 'pflege', titel: 'Fellpflege / Baden', rhythmus: { typ: 'intervall', wert: 8, einheit: 'wochen' }, vorlaufTage: 7, standard: false },
  { key: 'analdruesen', kategorie: 'pflege', titel: 'Analdrüsen kontrollieren', rhythmus: { typ: 'intervall', wert: 3, einheit: 'monate' }, vorlaufTage: 7, standard: false },
  { key: 'zaehne', kategorie: 'zaehne', titel: 'Zähne kontrollieren', rhythmus: { typ: 'intervall', wert: 4, einheit: 'wochen' }, vorlaufTage: 3, standard: true },
  { key: 'gewicht', kategorie: 'gewicht', titel: 'Wiegen', rhythmus: { typ: 'intervall', wert: 1, einheit: 'monate' }, vorlaufTage: 3, standard: true },
  { key: 'steuer', kategorie: 'organisatorisch', titel: 'Hundesteuer', rhythmus: { typ: 'jaehrlich', monat: 2, tag: 15 }, vorlaufTage: 14, standard: false, hinweis: 'Datum laut Steuerbescheid anpassen' },
  { key: 'haftpflicht', kategorie: 'organisatorisch', titel: 'Hundehaftpflicht', rhythmus: { typ: 'jaehrlich', monat: 1, tag: 1 }, vorlaufTage: 30, standard: false, hinweis: 'Datum laut Vertrag anpassen' },
  { key: 'op', kategorie: 'organisatorisch', titel: 'OP-/Krankenversicherung', rhythmus: { typ: 'jaehrlich', monat: 1, tag: 1 }, vorlaufTage: 30, standard: false, hinweis: 'Datum laut Vertrag anpassen' },
  { key: 'futter', kategorie: 'organisatorisch', titel: 'Futter nachbestellen', rhythmus: { typ: 'intervall', wert: 6, einheit: 'wochen' }, vorlaufTage: 5, standard: false },
];
