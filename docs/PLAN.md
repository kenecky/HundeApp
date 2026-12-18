# HundeApp – Planung

Pflege- und Terminkalender für **Luke** und **Lando** (beide Rüden).
Stand: Version 1 umgesetzt.

## 1. Rahmenbedingungen

| Thema | Entscheidung |
|---|---|
| Plattform | PWA (Web-App, auf dem Homescreen installierbar) |
| Gerät | Android (Samsung), Installation über **Chrome** |
| Nutzer | Ich + Freundin |
| Daten Phase 1 | Offline lokal auf dem Handy (IndexedDB) |
| Daten Phase 2 | Online-Datenbank mit Sync zwischen beiden Handys |
| Erinnerungen | Push-Benachrichtigungen + Kalender-Export (.ics) |
| Sprache | Deutsch |

## 2. Themen (Kategorien)

Gesundheit
- Impfungen (jede Impfung einzeln: Staupe, Parvo, HCC, Leptospirose, Tollwut, ggf. Zwingerhusten)
- Wurmkur / Kotprobe
- Zeckenschutz
- Flohschutz (oder Kombi mit Zeckenschutz)
- Tierarzt-Check-up
- Medikamente (Dauer- oder Kurmedikation, mit Dosierung)
- Zahnpflege / Zahnkontrolle
- Analdrüsen (optional)

Pflege
- Krallen schneiden
- Ohren kontrollieren/reinigen
- Fellpflege / Baden / Hundefriseur

Messwerte
- Gewicht (Verlauf)

Organisatorisches
- Hundesteuer
- Haftpflicht- / OP-Versicherung (Fälligkeit)
- Hundeschule / Kurse
- Futter nachbestellen

Entfällt (Rüden): Läufigkeit.

## 3. Datenmodell

Grundprinzip: **Regel (Aufgabe)** und **Ereignis (Erledigt-Eintrag)** sind getrennt.
Der nächste Termin = letztes Erledigt-Datum + Rhythmus.

```
Hund
  id (UUID), name, foto, geburtsdatum, rasse, kastriert,
  chipnummer, heimtierausweisNr, tierarzt, allergien, futter, notizen

Aufgabe            (gehört zu einem Hund)
  id, hundId, kategorie, titel, produkt,
  rhythmus: { typ, wert, einheit, saison? }
  startdatum, erinnerungVorlaufTage, aktiv, notizen

Erledigt           (Historie einer Aufgabe)
  id, aufgabeId, hundId, datum, produkt, charge, dosis,
  erledigtVon, notiz, foto?

Gewicht
  id, hundId, datum, kg
```

Alle Datensätze bekommen zusätzlich `erstelltAm`, `geaendertAm`, `geloescht` (Soft-Delete).
Das braucht man später für den Online-Sync – deshalb von Anfang an mit einbauen.

### Rhythmus-Typen

| Typ | Beispiel |
|---|---|
| Intervall ab letzter Erledigung | alle 4 Wochen Krallen, alle 3 Monate Wurmkur |
| Intervall mit Saison | Zeckenschutz alle 4 Wochen, nur März–Oktober |
| Fester Jahrestermin | Hundesteuer jedes Jahr am 15.02. |
| Einmalig | Nachkontrolle am 10.01. |

### Status einer Aufgabe

- **Überfällig** (rot): Fälligkeitsdatum überschritten
- **Bald fällig** (gelb): innerhalb der Vorlaufzeit
- **OK** (grün)
- **Pausiert**: z. B. außerhalb der Zeckensaison

### Vorlagen

Beim Anlegen eines Hundes werden Standard-Aufgaben vorgeschlagen (mit üblichen Rhythmen),
die man an- oder abwählt und anpasst.

## 4. Oberfläche

Oben Reiter: **Luke | Lando | Beide**

Untere Navigation:
1. **Übersicht** – Überfällig / Diese Woche / Demnächst, großer „Erledigt“-Knopf
2. **Kalender** – Monatsansicht, Farbe je Hund
3. **Pflegeplan** – alle Aufgaben des Hundes mit Rhythmus + nächstem Termin
4. **Profil** – Stammdaten, Gewichtsverlauf, Impfhistorie
5. **Einstellungen** – Backup, ICS-Export, Benachrichtigungen

Im Reiter „Beide“: gleiche Aufgabe für beide Hunde in einem Schritt abhaken.
„Erledigt“ ist mit einem Tipp machbar (Datum = heute), Details optional.

## 5. Technik

| Baustein | Wahl | Warum |
|---|---|---|
| Framework | React + TypeScript + Vite | verbreitet, schnell, gut wartbar |
| PWA | vite-plugin-pwa (Service Worker, Manifest) | offlinefähig, installierbar |
| Lokale DB | Dexie (IndexedDB) | einfach, robust, gut für späteren Sync |
| Datum | date-fns (de) | Intervallberechnung |
| UI | schlichtes eigenes CSS / Komponenten, mobil zuerst, Dark Mode | |
| Hosting | statisch über HTTPS (GitHub Pages, Netlify oder Cloudflare Pages) | PWA braucht HTTPS |
| Phase 2 Backend | Supabase (Postgres + Login + Realtime), Alternative Firebase | Sync, echte Push, ICS-Abo-Link |

### Hinweis Erinnerungen (wichtig)

- **Ohne Server (Phase 1)** kann eine PWA keine zuverlässig *zeitgesteuerten* Push-Nachrichten schicken.
  Möglich ist:
  - Benachrichtigung beim Öffnen der App für fällige Aufgaben
  - *Periodic Background Sync* (nur Chrome, nur installierte PWA): ca. 1× täglich Prüfung im
    Hintergrund – der Browser entscheidet über den Zeitpunkt, also „best effort“.
  - **ICS-Export**: Termine inkl. Erinnerung in den Samsung-/Google-Kalender übernehmen –
    das ist in Phase 1 die zuverlässigste Erinnerung.
- **Mit Server (Phase 2)**: echte Web-Push-Nachrichten (pünktlich, an beide Handys) und ein
  **ICS-Abo-Link**, der sich im Kalender automatisch aktualisiert.
- Samsung: Akku-Optimierung für Chrome ggf. ausschalten, sonst kommen Benachrichtigungen verspätet.

### Datensicherheit in Phase 1

- Lokale Daten können verloren gehen (Browserdaten löschen, Handywechsel).
- Deshalb: `navigator.storage.persist()` anfordern + **Backup als JSON-Datei** (Export/Import).
- Über den JSON-Export kann man die Daten vorübergehend auch an das zweite Handy übertragen.

## 6. Ausbaustufen

### Version 1 – Grundgerüst (offline)
- [x] Projekt-Setup (Vite, React, TS, PWA, Dexie) – Hosting folgt später
- [x] Hunde anlegen/bearbeiten (Luke, Lando vorbelegt)
- [x] Aufgaben mit Rhythmus anlegen, Vorlagen
- [x] „Erledigt“ + Historie, automatische Berechnung nächster Termin
- [x] Übersicht nach Fälligkeit, Reiter je Hund + „Beide“
- [x] JSON-Backup Export/Import

### Version 2 – Kalender & Erinnerungen
- [ ] Kalender-Monatsansicht
- [ ] ICS-Export (einzelne Aufgabe / alle)
- [ ] Benachrichtigungen (beim Öffnen + Periodic Background Sync)
- [x] Saisonale Rhythmen, Pausieren

### Version 3 – Mehr Details
- [ ] Gewichtsverlauf mit Diagramm
- [ ] Medikamente mit Dosierung
- [ ] Fotos/Dokumente (z. B. Impfpass-Seite)

### Version 4 – Online & gemeinsam
- [ ] Supabase: Login für beide, Sync der lokalen Daten
- [ ] Echte Push-Benachrichtigungen
- [ ] ICS-Abo-Link
- [ ] „Erledigt von“ (wer hat's gemacht)

## 7. Offene Fragen

- Hosting: vorerst keins. Repo ist privat → GitHub Pages nur mit GitHub Pro oder öffentlichem Repo;
  kostenlos mit privatem Repo: Netlify oder Cloudflare Pages. Ohne HTTPS-Hosting lässt sich die
  App nicht installieren.
- Gewicht wird in Version 1 als Wert beim „Erledigt“-Eintrag gespeichert; in Version 3 eigene Tabelle + Diagramm.
