# HundeApp 🐾

Pflege- und Terminkalender für **Luke** und **Lando** als PWA (Progressive Web App).
Impfungen, Wurmkur, Zecken- und Flohschutz, Krallen, Zähne, Gewicht, Organisatorisches –
jede Aufgabe mit eigenem Rhythmus, getrennt je Hund.

**App öffnen:** https://kenecky.github.io/HundeApp/
(auf dem Samsung in Chrome öffnen → Menü ⋮ → „App installieren“)

Planung und Ausbaustufen: [docs/PLAN.md](docs/PLAN.md)

## Veröffentlichen

Jeder Push startet die GitHub Action `.github/workflows/pages.yml`: Tests → Build → GitHub Pages.
Einstellung im Repo: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.

## Funktionen (Version 1)

- Reiter **Luke | Lando | Beide**
- **Übersicht** nach Fälligkeit: Überfällig / Diese Woche / Nächste 30 Tage
- **Ein-Tipp-Erledigen** mit „Rückgängig“; im Reiter „Beide“ gleiche Aufgaben für beide Hunde auf einmal
- Nächster Termin wird aus **letztem Erledigt-Datum + Rhythmus** berechnet
- Rhythmen: regelmäßig (Tage/Wochen/Monate/Jahre, optional nur in einer Saison), fester Jahrestermin, einmalig
- **Vorlagen** mit üblichen Intervallen, inkl. „zuletzt erledigt am“
- **Verlauf** je Aufgabe (Datum, Produkt, Charge bei Impfungen, Notiz)
- **Profil** je Hund (Foto, Geburtsdatum/Alter, Chip, Heimtierausweis, Tierarzt, Futter, Allergien) mit Impfhistorie
- **Sicherung** als JSON-Datei (Export über den Android-Teilen-Dialog, Import mit Zusammenführung)
- Offline, Daten lokal im Browser (IndexedDB), heller/dunkler Modus

## Funktionen (Version 2)

- **Kalender**: Monatsansicht mit Punkten je Hund, Tagesliste; spätere Termine werden vorausberechnet
- **Export in den Kalender (.ics)**: alle Aufgaben oder eine einzelne, ganztägig mit Erinnerung am Vortag 9 Uhr
- **Benachrichtigungen**: tägliche Prüfung im Hintergrund (Periodic Background Sync, nur installierte App in Chrome),
  7–21 Uhr, höchstens 1× pro Tag, gleiche Aufgaben beider Hunde zusammengefasst; Test-Knopf

## Funktionen (Version 3)

- **Gewicht**: Verlauf mit Diagramm im Profil, Eingabe direkt oder beim Abhaken von „Wiegen“
- **Medikamente**: Dosis, tägliche Gabe o. ä., optional „Kur endet am“; Übersicht „Aktuelle Medikamente“ im Profil
- **Fotos & Dokumente**: Impfpass, Befunde, Rechnungen (Foto oder PDF), je Hund oder je Aufgabe; Fotos werden verkleinert gespeichert
- Sicherung enthält Gewichte und Dokumente

## Entwicklung

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests (Terminberechnung, Datenbank, Backup)
npm run build    # Produktions-Build nach dist/
npm run preview  # Build lokal ansehen
```

### Auf dem Handy testen (ohne Hosting)

`npm run handy` baut die App und startet sie im WLAN; auf dem Handy die angezeigte
`http://192.168.…`-Adresse öffnen. Die App läuft dann, **installieren und offline nutzen
geht aber erst über HTTPS** (also mit Hosting).

## Technik

React 19 · TypeScript · Vite · vite-plugin-pwa · Dexie (IndexedDB) · date-fns

```
src/
  types.ts        Datenmodell (Hund, Aufgabe, Erledigt)
  schedule.ts     Terminberechnung + Status (getestet)
  db.ts           Datenbank, Aktionen, Backup (getestet)
  ics.ts          Kalenderdatei (getestet)
  faellig.ts      fällige Aufgaben + Benachrichtigungstext (getestet)
  benachrichtigung.ts  Erlaubnis, Periodic Sync, Test
  sw.ts           Service Worker: Offline-Cache, tägliche Erinnerung
  components/GewichtDiagramm.tsx, GewichtBereich.tsx, Dokumente.tsx
  vorlagen.ts     Kategorien und Standard-Aufgaben
  hooks.ts        Daten laden + Fälligkeiten berechnen
  components/     Karten, Dialoge, Toast
  views/          Übersicht, Pflegeplan, Detail, Formular, Vorlagen, Profil, Einstellungen
```

Alle Datensätze haben UUID, `erstelltAm`, `geaendertAm` und `geloescht` (Soft-Delete) –
Vorbereitung für den späteren Online-Sync.
