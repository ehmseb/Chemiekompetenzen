# Kompetenzraster Chemie

SchülerInnen schätzen sich bei den Kompetenzen des Chemieunterrichts selbst ein, über einen
persönlichen Link ohne Login und ohne Namen. Die Lehrperson sieht ihre Klassen im
Klassenüberblick und ordnet die Namen nur im eigenen Browser zu.

- Was als Nächstes ansteht: [`NAECHSTE-SCHRITTE.md`](NAECHSTE-SCHRITTE.md)
- Alle Dokumente (Produkt, Workflow, Vorlagen): [`docs/README.md`](docs/README.md)
- Arbeitsregeln für Agenten: [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md)
- Plattformen, Branches, CI und Deployment: [`docs/deployment-workflow.md`](docs/deployment-workflow.md)

## Projektstruktur

```
src/                    Server (Node 22, TypeScript, Express 5), Speicher Datei oder Postgres
public/                 Oberfläche (HTML, CSS, JavaScript ohne Framework)
data/kompetenzen.json   Grundliste der Themen und Kompetenzen
db-backup/              Nächtliche Datenbanksicherung (eigener Dienst)
test/                   Tests (node:test)
docs/                   Produkt, Workflow, Konzepte, Testberichte
```

## Lokal starten

Voraussetzungen: Node.js 22+. Docker nur für Tests gegen Postgres.

```bash
make setup     # Abhängigkeiten installieren
cp .env.example .env
make dev       # http://localhost:3000/lehrperson
```

Ohne `DATABASE_URL` speichert die App in `data/einschaetzungen.local.json`.

## Tests

Die CI ruft denselben Befehl auf.

```bash
make test      # npm run lint, dann npm test (Build mit Typprüfung, Tests)
```

Zusätzlich gegen Postgres, wie in der CI:

```bash
make db-up
TEST_DATABASE_URL=postgresql://app:app@localhost:5432/app make test
make db-down
```
