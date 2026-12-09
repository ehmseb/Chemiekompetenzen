# Arbeitsregeln

Gilt für das ganze Repository und für alle Agenten (Claude Code, Codex, …).
Startbefehle stehen in `README.md`; Plattformen, Branches und Deployment in
`docs/deployment-workflow.md`. Diese Datei wiederholt beides nicht.

Begriffe: **PR** heisst Änderungsantrag (Pull Request oder Merge Request, je nach
Code-Plattform). **CI** ist die automatische Prüfung, ihr Pflichtcheck heisst `test`.

## Modi

Im Zweifel gilt der Ideen-Chat.

- **Ideen-Chat (Normalfall):** nur im Chat. Keine Dateien ändern, nichts committen.
  Zu jeder vorgeschlagenen Regel nennen, mit welchem Test sie festgehalten würde.
- **Festhalten:** nur auf ausdrücklichen Wunsch («halte das fest»). Ergebnis als Dokument
  in `docs/`, kleiner Doku-PR nach `staging`.
- **Auftrag:** nur auf ausdrückliche Anweisung («setz das um»). Branch von `staging`,
  zuerst Tests, dann Code, PR nach `staging`.

## Vor dem Coden

1. Betroffene Dateien und Regeln lesen (diese Datei einmal, danach gezielt).
2. Bei neuer Funktion: Konzept in `docs/konzepte/` (Vorlage `konzept-vorlage.md`),
   wenn der Betreiber es verlangt oder die Änderung Server (`src/`) und Oberfläche
   (`public/`) betrifft.
3. Stufe bestimmen (unten).
4. Zuerst den Test schreiben, der die neue Regel festhält und rot ist. Die Testarten und
   ihre Gründe stehen in `docs/tests/teststrategie.md`.

## Stufen

| Stufe | Beispiele | Prüfung |
|---|---|---|
| 0 Doku | Konzept, Bericht, NAECHSTE-SCHRITTE | PR nach `staging`; geht mit dem nächsten Release mit |
| 1 Oberfläche | Layout, Texte, Formulare; Texte in `data/kompetenzen.json` | CI; Browserprüfschritte in NAECHSTE-SCHRITTE eintragen |
| 2 Verhalten | Logik, Schnittstellen, Speicher (Datei und Postgres) | CI; zusätzliche Tests für das neue Verhalten |
| 3 Migration | Datenbankschema; Kompetenz-IDs in `data/kompetenzen.json` umbenennen oder löschen; Einstellungen der Code- oder Hosting-Plattform | wie 2; Sicherung und Prüfung nach `docs/deployment-workflow.md` |

Gespeicherte Einschätzungen hängen an den Kompetenz-IDs. Eine umbenannte oder gelöschte ID
lässt sie still verwaisen; darum ist das Stufe 3.

## Datenschutz

- Der Server speichert und empfängt nie Namen von SchülerInnen. Er kennt nur Klasse,
  Zufallscode und Einschätzungen.
- Die Zuordnung Code → Name bleibt im Browser der Lehrperson. Keine Änderung darf Namen
  an den Server senden, in Logs schreiben oder in Links einbauen.

## Branches und Merge

- Nie direkt auf `main` oder `staging` committen.
- Feature-PRs gehen nach `staging`. Nach grüner CI merged der Agent selbst nach `staging`.
- `staging` → `main` nur auf ausdrückliche Anweisung des Betreibers, nie automatisch.
- Rote CI wird behoben, nie umgangen (keine Tests löschen, überspringen oder abschwächen).

## Umfang

- Nur den Auftrag umsetzen. Probleme ausserhalb des Auftrags nennen, nicht miterledigen.
- Steht eine Angabe im Server (`src/`, `data/`) und in der Oberfläche (`public/`), im selben
  PR beide ändern und mit einem Test absichern (Beispiel: `test/kompetenzen.test.ts`).
- Testbefehle in `README.md`, `Makefile` und der CI-Datei bleiben identisch; die CI ruft
  nur Ziele aus dem `Makefile` auf.
- Plattformangaben (Namen von Diensten, Menüs, Einstellungen, Plattformdateien) stehen nur
  in `docs/deployment-workflow.md` und in den Plattformdateien selbst. Plattformabhängiger
  Code wird dort in der Tabelle «Plattformen» geführt.

## Abschluss jeder Session mit Festhalten oder Auftrag

- `NAECHSTE-SCHRITTE.md` aktualisieren: nur offene Schritte, Erledigtes löschen.
- Neue Dokumente in `docs/README.md` eintragen.
- Neue Regeln, Risiken oder Testarten in `docs/tests/teststrategie.md` nachführen.
- Dem Betreiber nennen: PR, Prüfstatus, was im Browser zu prüfen ist (Seite, Weg,
  1280/390 px, erwartetes Ergebnis) oder dass nichts nötig ist.
- Nichts als geprüft melden, was nicht geprüft wurde.
