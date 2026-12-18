# Nächste Schritte

Stand: 18.12.2026. Nur aktuell notwendige Schritte. Erledigtes wird gelöscht.
Übersicht aller Dokumente: [`docs/README.md`](docs/README.md).

## 1. Betreiber

Stand Hosting: Production läuft (Release vom 18.12.2026, Healthcheck antwortet, Browserprüfung
U1 bis U4 bestanden). Production deployt erst nach grüner CI («Wait for CI» ist an).

- [ ] Staging-Umgebung einrichten nach
      [`docs/deployment-workflow.md`](docs/deployment-workflow.md#hosting), Abschnitt «Hosting»
      (eigenes Projekt, eigene Datenbank, Branch `staging`, Wait for CI).
- [ ] Danach Browserprüfung auf Staging (Vorlage `docs/tests/browserpruefung-vorlage.md`):
  - U1: `/lehrperson`, anmelden, Klasse mit 3 Links erzeugen, 1280 px → CSV wird heruntergeladen, Klasse erscheint.
  - U2: einen der Links öffnen, 390 px → Kompetenzen nach Themen, Einschätzung setzen bleibt nach Neuladen.
  - U3: `/lehrperson`, Klassenüberblick der Klasse, 1280 px → Einschätzung aus U2 sichtbar; Linkzettel mit QR-Code druckbar.
  - U4: einen SchülerInnen-Link öffnen, 390 px, Filter «Überfachlich» → S1 bis S7 erscheinen, S1 mit «Unklarheiten zum Auftrag klären».

## 2. Wartet auf Antwort von aussen

## 3. Agenten auf Auftrag

- [ ] «Mit GymiMate üben» kopiert nur einen Text; ein direkter Sprung in GymiMate fehlt.
- [ ] Ein Passwort für alle Lehrpersonen; mehrere Lehrpersonen mit eigenen Klassen gibt es noch nicht.
- [ ] Aktuelles Thema für den Pionierstatus wählt jede SchülerIn selbst; später ev. pro Klasse festlegen.
- [ ] Browser-Rauchtests erneut vorschlagen nach dem ersten Einsatz mit einer Klasse oder vor
      dem nächsten grösseren Feature an der Oberfläche
      ([`docs/tests/teststrategie.md`](docs/tests/teststrategie.md#browser-rauchtests)).
