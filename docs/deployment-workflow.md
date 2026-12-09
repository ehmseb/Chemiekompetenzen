# Branch- und Deployment-Workflow

Einzige Stelle für Branchnamen, CI-Ablauf und Deployment. Andere Dokumente verweisen hierher.

## Branches

- **`main`** – Production. Das Railway-Projekt «Production» deployt nur von hier.
- **`staging`** – Abnahme. Das Railway-Projekt «Staging» deployt nur von hier.
- Feature-Branches immer von `staging` abzweigen. Präfix für Claude: `claude/<aufgabe>`,
  für andere Agenten siehe `AGENTS.md`.

## Ablauf

1. Feature-Branch von `staging` erstellen.
2. PR nach `staging` öffnen.
3. CI abwarten: Job `test` mit `make setup` und `make test` (Lint, dann `npm test` mit
   Build inkl. Typprüfung und Tests mit Datei-Speicher und Postgres). Die CI läuft bei
   jedem PR, auch bei reiner Doku.
4. Nach grüner CI nach `staging` mergen, Staging-Deployment und Browserprüfung.
5. Auf Anweisung des Betreibers: PR `staging` → `main`, CI abwarten, mergen.
6. Production kontrollieren: Deploy-Status auf Railway, `/healthz` antwortet `{"ok":true}`,
   Logs ohne Fehler.

## Feste Regeln

- Keine direkten Commits auf `main` oder `staging`.
- Production deployt erst nach grüner CI für genau diesen Commit («Wait for CI»).
- **Migrationen** (alle Arten):
  1. Änderungen am Datenbankschema in `src/store.ts` (die App führt es beim Start aus),
  2. Umbenennen oder Löschen von Kompetenz-IDs in `data/kompetenzen.json`.

  Vor dem Merge nach `main` auf Staging ausgeführt und geprüft; vorher eine Sicherung von
  Production von Hand, Name im PR.

## Sicherung

Railway → Projekt «Production» → Dienst *Postgres* → *Backups* → *Create Backup*.
Name der Sicherung im PR nennen. Zurückspielen nur auf Anweisung des Betreibers.

## Railway einrichten

GitHub Pages allein reicht nicht, weil die Einschätzungen gespeichert werden müssen.
Darum: Code auf GitHub, App und Datenbank auf Railway. Zwei getrennte Projekte, damit
Variablen und echte Klassendaten nie in der Abnahme landen.

Für **jedes** der beiden Projekte («Staging» aus `staging`, «Production» aus `main`):

1. Railway: neues Projekt → *Deploy from GitHub repo* → dieses Repo.
2. Beim App-Dienst unter *Settings → Source* den Branch setzen (`staging` bzw. `main`)
   und *Wait for CI* einschalten.
3. Im selben Projekt *+ New → Database → PostgreSQL*.
4. Beim App-Dienst unter *Variables* setzen:
   - `LP_PASSWORT` = langes Passwort (mindestens 10 Zeichen), pro Projekt verschieden
   - `SESSION_SECRET` = Zufallswert (z. B. `openssl rand -hex 32`), pro Projekt verschieden
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
5. *Settings → Networking → Generate Domain*. Region *EU West (Amsterdam)* für App und Datenbank.
6. Die Tabellen legt die App beim Start selbst an.

`railway.json` enthält Build, Start und Healthcheck (`/healthz`).
