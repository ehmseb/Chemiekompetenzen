# Nächste Schritte

Stand: 09.12.2026. Nur aktuell notwendige Schritte. Erledigtes wird gelöscht.
Übersicht aller Dokumente: [`docs/README.md`](docs/README.md).

## 1. Betreiber

- [ ] Nach grüner CI im PR «Projektgerüst»: Branch-Schutz für `main` und `staging`
      aktivieren (kein direkter Push, Pflichtcheck `test`).
- [ ] Release `staging` → `main` anweisen, damit beide Branches denselben Stand haben.
- [ ] Railway einrichten: zwei Projekte «Staging» und «Production» nach
      [`docs/deployment-workflow.md`](docs/deployment-workflow.md#railway-einrichten).
- [ ] Danach Browserprüfung auf Staging (Vorlage `docs/tests/browserpruefung-vorlage.md`):
  - U1: `/lehrperson`, anmelden, Klasse mit 3 Links erzeugen, 1280 px → CSV wird heruntergeladen, Klasse erscheint.
  - U2: einen der Links öffnen, 390 px → Kompetenzen nach Themen, Einschätzung setzen bleibt nach Neuladen.
  - U3: `/lehrperson`, Klassenüberblick der Klasse, 1280 px → Einschätzung aus U2 sichtbar; Linkzettel mit QR-Code druckbar.

## 2. Wartet auf Antwort von aussen

## 3. Agenten auf Auftrag

- [ ] «Mit GymiMate üben» kopiert nur einen Text; ein direkter Sprung in GymiMate fehlt.
- [ ] Ein Passwort für alle Lehrpersonen; mehrere Lehrpersonen mit eigenen Klassen gibt es noch nicht.
- [ ] Aktuelles Thema für den Pionierstatus wählt jede SchülerIn selbst; später ev. pro Klasse festlegen.
