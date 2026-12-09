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
5. Auf Anweisung des Betreibers: PR `staging` → `main`, CI abwarten, mergen (Merge-Commit).
   Danach haben beide Branches denselben Inhalt; der zusätzliche Merge-Commit auf `main`
   ist normal.
6. Production kontrollieren: Deploy-Status auf Railway, `/healthz` antwortet `{"ok":true}`,
   Logs ohne Fehler.

## Feste Regeln

- Keine direkten Commits auf `main` oder `staging` (durchgesetzt vom Ruleset, siehe unten).
- Production deployt erst nach grüner CI für genau diesen Commit («Wait for CI»).
- **Migrationen** (alle Arten):
  1. Änderungen am Datenbankschema in `src/store.ts` (die App führt es beim Start aus),
  2. Umbenennen oder Löschen von Kompetenz-IDs in `data/kompetenzen.json`.

  Vor dem Merge nach `main` auf Staging ausgeführt und geprüft; vorher eine Sicherung von
  Production von Hand, Name im PR.

## Branch-Schutz (GitHub-Ruleset)

Ein einziges Ruleset schützt `main` und `staging`. Rulesets gibt es kostenlos für öffentliche
Repositories; für private braucht es GitHub Pro oder Team. Eingerichtet wird in zwei Etappen,
weil GitHub den Check `test` erst zur Auswahl anbietet, wenn er einmal gelaufen ist.

**Etappe 1, beim Anlegen des Repositorys:**
GitHub → *Settings → Rules → Rulesets → New ruleset → New branch ruleset*

1. *Ruleset Name* `main und staging`, *Enforcement status* `Active`.
2. *Bypass list* leer lassen.
3. *Target branches → Add target → Include by pattern*: `main`, dann `staging`.
4. Unter *Rules* einschalten:
   - *Restrict deletions*
   - *Block force pushes*
   - *Require a pull request before merging*, *Required approvals* `0`
5. *Create*.

**Etappe 2, nach dem ersten grünen CI-Lauf** (PR «Projektgerüst»):
im selben Ruleset *Require status checks to pass → Add checks* → `test` mit der Quelle
*GitHub Actions* wählen. *Require branches to be up to date before merging* bleibt aus.

**Warum so:**

| Einstellung | Grund |
|---|---|
| Ruleset statt *Branch protection rule* | Eine Regel für beide Branches statt zwei, die man doppelt pflegt; klare Ausnahmeliste. |
| Bypass list leer | Auch der Betreiber kann den Schutz nicht nebenbei umgehen. Wenn nötig, Ruleset bewusst kurz deaktivieren. |
| Restrict deletions, Block force pushes | Die Branches und ihre Geschichte bleiben erhalten; Railway deployt nie einen Stand, der danach verschwindet. |
| Pull request nötig | Jede Änderung hat eine PR-Beschreibung nach Vorlage, und die CI läuft immer. |
| Required approvals `0` | Ein Betreiber allein kann den eigenen PR nicht freigeben, und der Agent merged nach grüner CI selbst nach `staging` (`CLAUDE.md`). Die Kontrolle liegt beim Pflichtcheck und bei der Anweisung für `main`. |
| Pflichtcheck `test` von GitHub Actions | Ohne grüne CI kein Merge. Die Quelle festlegen, damit kein anderer Dienst einen Check `test` melden kann. |
| Branches nicht «up to date» verlangen | Bei einem Betreiber kommen sich PRs selten in die Quere; es wäre nur Mehraufwand. |

**Prüfen:** `gh api repos/<owner>/<repo>/rules/branches/main` (und `.../staging`) listet
`deletion`, `non_fast_forward`, `pull_request` und `required_status_checks`.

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
