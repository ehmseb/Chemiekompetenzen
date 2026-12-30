# Plattformen, Branches und Deployment

Einzige Stelle für Plattformen, Branchnamen, Branch-Schutz, CI-Ablauf, Hosting und
Sicherung. Andere Dokumente verweisen hierher.

Aufbau: Jeder Abschnitt nennt zuerst die **Anforderungen**. Sie gelten auf jeder Plattform.
Darunter steht die **Umsetzung** auf der gewählten Plattform. Bei einem Plattformwechsel
werden nur die Umsetzungen, die Tabelle «Plattformen» und der dort genannte
plattformabhängige Code angepasst.

## Plattformen

| Baustein | Gewählt | Plattformdateien und -orte |
|---|---|---|
| Code-Plattform (Repository, PRs, Branch-Schutz) | GitHub | `.github/pull_request_template.md` |
| CI | GitHub Actions | `.github/workflows/ci.yml` |
| Abhängigkeits-Updates | Dependabot (npm, GitHub Actions; monatlich, gebündelt, Ziel `staging`) | `.github/dependabot.yml` |
| Hosting (Staging, Production) | Railway | `railway.json` (Build, Start, Healthcheck); übrige Einstellungen im Railway-Dashboard |
| Datenbank | Postgres auf Railway | – |
| Datenbanksicherung | geplanter Dienst und Bucket auf Railway | `db-backup/` (Skripte ohne Plattformbezug) |
| Lokale Datenbank | Docker Compose | `compose.yaml` |

**Plattformabhängiger Code** (bei einem Hosting-Wechsel prüfen, Stufe 2):

| Stelle | Was | Warum |
|---|---|---|
| `src/server.ts` | `RAILWAY_ENVIRONMENT` schaltet den sicheren Modus (Secure-Cookie) ein | erkennt die Hosting-Umgebung zusätzlich zu `NODE_ENV=production` |
| `src/store.ts` | Hosts `*.railway.internal` gelten als intern, ohne SSL | interne Datenbankverbindung der Plattform |
| `src/app.ts` | `trust proxy` = 1 | die Plattform steht als ein Proxy vor der App |

## Branches

- **`main`** – Production. Die Production-Umgebung deployt nur von hier.
- **`staging`** – Abnahme. Die Staging-Umgebung deployt nur von hier.
- Feature-Branches immer von `staging` abzweigen. Präfix für Claude: `claude/<aufgabe>`,
  für andere Agenten siehe `AGENTS.md`.
- **`staging` ist der Standardbranch des Repositorys** (seit 15.12.2026). Folgen:
  - Neue PRs zielen von selbst auf `staging`. Für den Release-PR `staging` → `main` muss
    `main` ausdrücklich als Ziel gewählt werden.
  - Sicherheits-PRs von Dependabot zielen auf `staging` und gehen wie jede Änderung über
    `staging` nach `main`.
  - `Closes #<nummer>` in einem PR schliesst das Issue beim Merge nach `staging`.

## Ablauf

1. Feature-Branch von `staging` erstellen.
2. PR nach `staging` öffnen.
3. CI abwarten: `make setup` und `make test` (Lint, dann `npm test` mit Build inkl.
   Typprüfung und Tests mit Datei-Speicher und Postgres). Der Check heisst `test` und läuft
   bei jedem PR, auch bei reiner Doku. Was die Tests abdecken: `docs/tests/teststrategie.md`.
4. Nach grüner CI nach `staging` mergen, Staging-Deployment und Browserprüfung.
5. Auf Anweisung des Betreibers: PR `staging` → `main`, CI abwarten, mergen (Merge-Commit).
   Danach haben beide Branches denselben Inhalt; der zusätzliche Merge-Commit auf `main`
   ist normal.
6. Production kontrollieren: Deploy-Status, `/healthz` antwortet `{"ok":true}`, Logs ohne
   Fehler.

## Feste Regeln

- Keine direkten Commits auf `main` oder `staging` (durchgesetzt vom Branch-Schutz).
- Production deployt erst nach grüner CI für genau diesen Commit.
- **Migrationen** (alle Arten):
  1. Änderungen am Datenbankschema in `src/store.ts` (die App führt es beim Start aus),
  2. Umbenennen oder Löschen von Kompetenz-IDs in `data/kompetenzen.json`.

  Vor dem Merge nach `main` auf Staging ausgeführt und geprüft; vorher eine Sicherung von
  Production von Hand, Name im PR.

## Branch-Schutz

### Anforderungen

Für `main` und `staging`, an genau einer Stelle der Code-Plattform eingerichtet:

1. Branches können nicht gelöscht werden.
2. Ihre Geschichte kann nicht überschrieben werden (kein Force-Push).
3. Änderungen nur über einen PR.
4. Keine Freigabe durch eine zweite Person nötig (0 Freigaben). Ein Betreiber allein kann
   den eigenen PR nicht freigeben, und der Agent merged nach grüner CI selbst nach `staging`
   (`CLAUDE.md`). Arbeiten mehrere Menschen mit: 1 Freigabe und `CLAUDE.md` anpassen.
5. Merge nur, wenn der Pflichtcheck `test` aus der eigenen CI grün ist. Die Quelle des
   Checks ist festgelegt, damit kein anderer Dienst einen Check gleichen Namens melden kann.
6. Niemand ist ausgenommen, auch der Betreiber nicht. Wenn nötig, den Schutz bewusst kurz
   ausschalten.
7. Nicht verlangt: dass ein PR vor dem Merge auf dem neusten Stand des Ziel-Branchs ist.

Eingerichtet wird in zwei Etappen: **Etappe 1** (Punkte 1–4, 6) beim Anlegen des
Repositorys, **Etappe 2** (Punkt 5) nach dem ersten CI-Lauf. Viele Plattformen bieten einen
Check erst zur Auswahl an, wenn er einmal gelaufen ist.

### Umsetzung auf GitHub (Ruleset)

Eingerichtet als Ruleset `main und staging`. Rulesets gibt es kostenlos für öffentliche
Repositories; für private braucht es einen bezahlten Plan (GitHub Pro oder Team).

**Etappe 1:** *Settings → Rules → Rulesets → New ruleset → New branch ruleset*

1. *Ruleset Name* `main und staging`, *Enforcement status* `Active`.
2. *Bypass list* leer lassen.
3. *Target branches → Add target → Include by pattern*: `main`, dann `staging`.
4. Unter *Rules*: *Restrict deletions*, *Block force pushes*,
   *Require a pull request before merging* mit *Required approvals* `0`.
5. *Create*.

**Etappe 2:** im selben Ruleset *Require status checks to pass → Add checks* → `test` mit
der Quelle *GitHub Actions*. *Require branches to be up to date before merging* bleibt aus.

Ein Ruleset statt zweier *Branch protection rules*: eine Regel für beide Branches, klare
Ausnahmeliste.

**Prüfen:** `gh api repos/ehmseb/Chemiekompetenzen/rules/branches/main` (und `.../staging`)
listet `deletion`, `non_fast_forward`, `pull_request` und `required_status_checks`.

## Hosting

### Anforderungen

1. Zwei getrennte Umgebungen, **Staging** und **Production**, jede mit eigener Datenbank
   und eigenen Variablen (`LP_PASSWORT` und `SESSION_SECRET` pro Umgebung verschieden).
   Echte Klassendaten liegen nie in Staging.
2. Staging deployt nur von `staging`, Production nur von `main`, automatisch nach dem Merge.
3. Deployt wird erst, wenn die CI für genau diesen Commit grün ist.
4. Die Plattform fragt vor dem Umschalten den Healthcheck `/healthz` ab.
5. Geheimnisse stehen nur in den Variablen der Plattform, nie im Repository.
6. Region: EU, für App und Datenbank.
7. Ohne `DATABASE_URL` speichert die App in eine Datei; auf Staging und Production ist
   `DATABASE_URL` immer gesetzt.

### Umsetzung auf Railway

Zwei Railway-Projekte, «Staging» und «Production». In jedem:

1. *New Project → Deploy from GitHub repo* → dieses Repository.
2. Beim App-Dienst unter *Settings → Source* den Branch setzen (`staging` bzw. `main`)
   und *Wait for CI* einschalten.
3. *+ New → Database → PostgreSQL*.
4. Beim App-Dienst unter *Variables*:
   - `LP_PASSWORT` = langes Passwort (mindestens 10 Zeichen)
   - `SESSION_SECRET` = Zufallswert (z. B. `openssl rand -hex 32`)
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
5. *Settings → Networking → Generate Domain*. Region *EU West (Amsterdam)* für App und
   Datenbank.
6. Build, Start und Healthcheck stehen in `railway.json`. Die Tabellen legt die App beim
   Start selbst an.

Menünamen ändern sich gelegentlich; im Zweifel die aktuelle Railway-Dokumentation prüfen.

## Sicherung

### Anforderungen

1. Jede Nacht eine Sicherung der Production-Datenbank ausserhalb ihres Datenträgers,
   30 Tage aufbewahrt. Schlägt sie fehl, ist der Lauf rot.
2. Vor jeder Migration eine Sicherung von Hand; ihr Dateiname steht im PR.
3. Zurückspielen nur auf Anweisung des Betreibers.

Die Skripte in `db-backup/` (Image, `backup.sh`, `restore.sh`) brauchen nur Postgres und einen
S3-Speicher. Das Postgres-Image darin muss mindestens so neu sein wie die Datenbank.

### Umsetzung auf Railway

Sicherungen des Datenträgers von Hand gibt es im Hobby-Plan nicht, darum ein geplanter Dienst.
Im Projekt mit der Production-Datenbank:

1. *+ Create → Bucket*, Name `db-backups`, Region EU.
2. *+ Create → GitHub Repo* → dieses Repository, Name `db-backup`, Branch `main`,
   *Root Directory* `db-backup`, *Cron Schedule* `0 2 * * *` (UTC), *Restart Policy* `Never`.
3. *Variables*: `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` und aus den Zugangsdaten des
   Buckets `BUCKET`, `ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
   `AWS_DEFAULT_REGION`.

**Von Hand sichern:** den Dienst `db-backup` mit *Run now* starten. Im Log steht
`Gespeichert: backup-JJJJMMTT-HHMMSS.dump`.

**Zurückspielen:**
1. Variable `RESTORE_FILE` = `list` setzen und starten: Das Log zeigt die Sicherungen.
2. `RESTORE_FILE` und `RESTORE_CONFIRM` beide auf den Dateinamen setzen und starten. Das ersetzt
   den ganzen Inhalt der Datenbank.
3. Beide Variablen löschen, die App neu starten, eine Klasse kontrollieren.
