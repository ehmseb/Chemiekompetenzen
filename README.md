# Kompetenzraster Chemie

Prototyp. SchülerInnen schätzen sich bei den Kompetenzen des Chemieunterrichts selbst ein
(«kann ich noch nicht», «gut genug», «besonders gut»). Die Lehrperson sieht die Klasse im
Klassenüberblick. Gestaltung nach dem GymiMate-Designsystem.

## Datenschutz in einem Satz

Der Server kennt nur **Klasse, Zufallscode und Einschätzungen**, keine Namen. Die Zuordnung
Code → Name liegt als CSV-Datei bei der Lehrperson und wird nur im Browser gelesen.

## Wie es funktioniert

- **SchülerInnen** bekommen einen Link `https://…/k/<code>` mit 12 Zeichen Zufallscode
  (rund 59 Bit, nicht erratbar; falsche Versuche werden gebremst). Kein Login, keine Namen.
  Jede Änderung wird sofort gespeichert.
- **Lehrperson** meldet sich unter `/lehrperson` mit dem Passwort aus `LP_PASSWORT` an und kann
  - Links für eine Klasse erzeugen (es wird sofort eine CSV `klasse;code;link;name` heruntergeladen),
  - in dieser CSV die Spalte `name` ausfüllen und sie als **Namensliste** laden
    (bleibt im Browser; auf Wunsch auf diesem Gerät gemerkt),
  - den Klassenüberblick pro Thema ansehen (Handlungsbedarf, Raster, Pionierstatus),
  - **Linkzettel** mit QR-Code und Namen drucken,
  - einzelne Links oder ganze Klassen löschen (z. B. Ende Schuljahr).
- Die Kompetenzliste steht in `data/kompetenzen.json`. Lernziele erscheinen nicht.

## Lokal starten

```bash
npm install
LP_PASSWORT=ein-langes-passwort npm run dev
# http://localhost:3000/lehrperson
```

Ohne `DATABASE_URL` speichert die App in `data/einschaetzungen.local.json`.

## Tests

```bash
npm test                                             # mit Datei-Speicher
TEST_DATABASE_URL=postgres://… npm test              # zusätzlich gegen Postgres
```

## Auf Railway veröffentlichen

GitHub Pages allein reicht nicht, weil die Einschätzungen gespeichert werden müssen.
Darum: Code auf GitHub, App und Datenbank auf Railway.

1. Railway: neues Projekt → *Deploy from GitHub repo* → dieses Repo.
2. Im selben Projekt *+ New → Database → PostgreSQL*.
3. Beim App-Dienst unter *Variables* setzen:
   - `LP_PASSWORT` = langes Passwort (mindestens 10 Zeichen)
   - `SESSION_SECRET` = Zufallswert (z. B. `openssl rand -hex 32`)
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
4. *Settings → Networking → Generate Domain*. Region *EU West (Amsterdam)* für App und Datenbank.
5. Die Tabellen legt die App beim Start selbst an.

`railway.json` enthält Build, Start und Healthcheck (`/healthz`).

## Technik

Node 22, TypeScript, Express 5, Postgres (`pg`) oder Datei. Frontend ohne Framework
(HTML, CSS, JavaScript in `public/`), Schrift IBM Plex Sans lokal (kein Google Fonts).
Sicherheitskopfzeilen: CSP nur `'self'`, `Referrer-Policy: no-referrer` (der Code steht
in der Adresse), `noindex`. Cookie der Lehrperson: HttpOnly, SameSite=Strict, Secure, 12 h.

## Offene Punkte für nach dem Prototyp

- Knopf «Mit GymiMate üben» kopiert nur einen Text; ein direkter Sprung in GymiMate fehlt.
- Ein Passwort für alle Lehrpersonen; mehrere Lehrpersonen mit eigenen Klassen gibt es noch nicht.
- Aktuelles Thema für den Pionierstatus wählt jede SchülerIn selbst; später ev. pro Klasse festlegen.
