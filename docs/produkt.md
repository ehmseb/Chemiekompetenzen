# Produkt: Was das Kompetenzraster heute kann

SchülerInnen schätzen sich bei den Kompetenzen des Chemieunterrichts selbst ein
(«kann ich noch nicht», «gut genug», «besonders gut»). Die Lehrperson sieht die Klasse im
Klassenüberblick. Gestaltung nach dem GymiMate-Designsystem.

## Datenschutz

Der Server kennt nur **Klasse, Stundentafel, Zufallscode und Einschätzungen**, keine Namen. Die Zuordnung
Code → Name liegt als CSV-Datei bei der Lehrperson und wird nur im Browser gelesen.
Die zugehörige Arbeitsregel steht in `CLAUDE.md` (Abschnitt Datenschutz).

## SchülerInnen

- Link `https://…/k/<code>` mit 12 Zeichen Zufallscode (rund 59 Bit, nicht erratbar;
  falsche Versuche werden gebremst). Kein Login, keine Namen.
- Jede Änderung wird sofort gespeichert.
- Als Erstes wählt die SchülerIn das aktuelle Thema (bleibt auf dem Gerät). Erst danach
  erscheint der Status.

## Status

Es zählen die Basis-Kompetenzen im aktuellen und im vorherigen Thema.

| Status | Bedeutung |
|---|---|
| on track | alle mindestens «gut genug» |
| off track | mindestens eine «kann ich noch nicht» |
| noch offen | keine «kann ich noch nicht», aber es fehlen Einschätzungen |

## Stufen

| Buchstabe | Stufe | Bedeutung |
|---|---|---|
| B | Basis | nötig, um im nächsten Thema mitzukommen; zählt für den Status |
| S | Standard | Ziel für alle am Ende des Themas |
| E | Erweiterung | für Schnelle |
| Ü | Überfachlich | selbstständiges Lernen in allen Themen |

Die überfachlichen Kompetenzen heissen in der Anzeige Ü1 bis Ü7, gespeichert bleiben die IDs
S1 bis S7. Das Feld `nachweis` steht nur in der Kompetenzliste und wird nicht angezeigt.

## Lehrperson

Anmeldung unter `/lehrperson` mit dem Passwort aus `LP_PASSWORT`. Die Lehrperson kann

- Links für eine Klasse erzeugen und dabei die Stundentafel wählen (es wird sofort eine CSV `klasse;code;link;name` heruntergeladen),
- in dieser CSV die Spalte `name` ausfüllen und sie als **Namensliste** laden
  (bleibt im Browser; auf Wunsch auf diesem Gerät gemerkt),
- den Klassenüberblick pro Thema ansehen (Handlungsbedarf, Raster, Status),
- **Linkzettel** mit QR-Code und Namen drucken,
- **Kompetenzen bearbeiten**: hinzufügen, Text und Stufe ändern, entfernen (gilt für alle Klassen;
  Einzelheiten in [`konzepte/kompetenzen-bearbeiten.md`](konzepte/kompetenzen-bearbeiten.md)),
- einzelne Links oder ganze Klassen löschen (z. B. Ende Schuljahr).

## Kompetenzliste

`data/kompetenzen.json` ist die Grundliste für Themen und Kompetenzen. Änderungen der
Lehrperson stehen in der Datenbank und werden beim Ausliefern darübergelegt. Lernziele
erscheinen nicht.

Themen, Reihenfolge und Semester hängen von der Stundentafel der Klasse ab (`alt` oder `neu`,
Abschnitt `stundentafeln` in derselben Datei). Einzelheiten:
[`konzepte/stundentafeln.md`](konzepte/stundentafeln.md).

## Technik und Sicherheit

- Node 22, TypeScript, Express 5, Postgres (`pg`) oder Datei. Die Tabellen legt die App
  beim Start selbst an.
- Oberfläche ohne Framework (HTML, CSS, JavaScript in `public/`), Schrift IBM Plex Sans
  lokal (kein Google Fonts).
- Sicherheitskopfzeilen: CSP nur `'self'`, `Referrer-Policy: no-referrer` (der Code steht
  in der Adresse), `noindex`.
- Cookie der Lehrperson: HttpOnly, SameSite=Strict, Secure, 12 h.
