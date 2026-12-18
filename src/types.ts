// Gemeinsame Felder für alle Datensätze – nötig für den späteren Online-Sync.
export interface SyncFelder {
  id: string; // UUID
  erstelltAm: string; // ISO-Zeitstempel
  geaendertAm: string; // ISO-Zeitstempel
  geloescht: boolean; // Soft-Delete
}

export interface Hund extends SyncFelder {
  name: string;
  farbe: string; // Akzentfarbe in der App
  foto?: string; // Data-URL (verkleinert)
  geburtsdatum?: string; // yyyy-MM-dd
  rasse?: string;
  kastriert?: boolean;
  chipnummer?: string;
  heimtierausweisNr?: string;
  tierarzt?: string;
  allergien?: string;
  futter?: string;
  notizen?: string;
  reihenfolge: number;
}

export type Kategorie =
  | 'impfung'
  | 'parasiten'
  | 'tierarzt'
  | 'medikament'
  | 'zaehne'
  | 'pflege'
  | 'gewicht'
  | 'organisatorisch';

export type Einheit = 'tage' | 'wochen' | 'monate' | 'jahre';

export type Rhythmus =
  | {
      typ: 'intervall';
      wert: number;
      einheit: Einheit;
      // Optional: nur innerhalb dieser Monate (1–12), z. B. Zeckenschutz März–Oktober
      saison?: { vonMonat: number; bisMonat: number };
    }
  | { typ: 'jaehrlich'; monat: number; tag: number } // fester Jahrestermin
  | { typ: 'einmalig'; datum: string }; // yyyy-MM-dd

export interface Aufgabe extends SyncFelder {
  hundId: string;
  kategorie: Kategorie;
  titel: string;
  produkt?: string;
  rhythmus: Rhythmus;
  startdatum: string; // yyyy-MM-dd – erste Fälligkeit, solange nie erledigt
  vorlaufTage: number; // ab wann „bald fällig“
  aktiv: boolean;
  notizen?: string;
}

export interface Erledigt extends SyncFelder {
  aufgabeId: string;
  hundId: string;
  datum: string; // yyyy-MM-dd
  produkt?: string;
  charge?: string;
  dosis?: string;
  notiz?: string;
}

export type Status = 'ueberfaellig' | 'bald' | 'ok' | 'pausiert' | 'abgeschlossen' | 'inaktiv';
