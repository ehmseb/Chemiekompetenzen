# Produkt: Was das Kompetenzraster heute kann

SchülerInnen schätzen sich bei den Kompetenzen des Chemieunterrichts selbst ein
(«kann ich noch nicht», «gut genug», «besonders gut»). Die Lehrperson sieht die Klasse im
Klassenüberblick. Gestaltung nach dem GymiMate-Designsystem.

## Datenschutz

Der Server kennt nur **Klasse, Zufallscode und Einschätzungen**, keine Namen. Die Zuordnung
Code → Name liegt als CSV-Datei bei der Lehrperson und wird nur im Browser gelesen.
Die zugehörige Arbeitsregel steht in `CLAUDE.md` (Abschnitt Datenschutz).

## SchülerInnen

- Link `https://…/k/<code>` mit 12 Zeichen Zufallscode (rund 59 Bit, nicht erratbar;
  falsche Versuche werden gebremst). Kein Login, keine Namen.
- Jede Änderung wird sofort gespeichert.

## Lehrperson

Anmeldung unter `/lehrperson` mit dem Passwort aus `LP_PASSWORT`. Die Lehrperson kann

- Links für eine Klasse erzeugen (es wird sofort eine CSV `klasse;code;link;name` heruntergeladen),
- in dieser CSV die Spalte `name` ausfüllen und sie als **Namensliste** laden
  (bleibt im Browser; auf Wunsch auf diesem Gerät gemerkt),
- den Klassenüberblick pro Thema ansehen (Handlungsbedarf, Raster, Pionierstatus),
- **Linkzettel** mit QR-Code und Namen drucken,
- einzelne Links oder ganze Klassen löschen (z. B. Ende Schuljahr).

## Kompetenzliste

`data/kompetenzen.json` ist die einzige Quelle für Themen und Kompetenzen. Lernziele
erscheinen nicht.

## Technik und Sicherheit

- Node 22, TypeScript, Express 5, Postgres (`pg`) oder Datei. Die Tabellen legt die App
  beim Start selbst an.
- Oberfläche ohne Framework (HTML, CSS, JavaScript in `public/`), Schrift IBM Plex Sans
  lokal (kein Google Fonts).
- Sicherheitskopfzeilen: CSP nur `'self'`, `Referrer-Policy: no-referrer` (der Code steht
  in der Adresse), `noindex`.
- Cookie der Lehrperson: HttpOnly, SameSite=Strict, Secure, 12 h.
