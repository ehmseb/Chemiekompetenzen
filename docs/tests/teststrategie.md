# Teststrategie

Stand: 30.12.2026. Was wird wie getestet, und warum. Kommt eine Regel oder ein Risiko dazu,
wird diese Datei im selben PR nachgeführt.

## Risiken und Testarten

| Risiko | Testart | Wo es läuft | Datei |
|---|---|---|---|
| Namen von SchülerInnen gelangen auf den Server | API-Test: Klassenüberblick liefert nur Codes und Einschätzungen | CI | `test/app.test.ts` |
| Fremde sehen Klassendaten | API-Tests: Lehrpersonen-API und QR-Codes ohne Anmeldung gesperrt; abgelaufene oder manipulierte Sitzung ungültig | CI | `test/app.test.ts` |
| Ungültige Eingaben werden gespeichert | API-Tests: Klasse, Anzahl, Kompetenz-ID und Stufe werden geprüft | CI | `test/app.test.ts` |
| Codes sind erratbar oder doppelt | API-Test: 12 Zeichen aus festem Alphabet, eindeutig | CI | `test/app.test.ts` |
| Code verrät sich über Adresse oder Einbettung | API-Test: `Referrer-Policy: no-referrer`, CSP nur `'self'` | CI | `test/app.test.ts` |
| Speicher verhält sich in Production anders als lokal | Alle API-Tests laufen je mit Datei-Speicher und gegen Postgres | CI (Postgres-Dienst; fehlt er, schlägt die CI fehl), lokal mit `make db-up` | `test/app.test.ts` |
| Oberfläche und Kompetenzliste laufen auseinander | Regeltests: Grundkompetenz-IDs und `sol` existieren als Themen; jede Kompetenz hat ein Thema | CI | `test/kompetenzen.test.ts` |
| Status oder Stufen werden falsch oder auf den beiden Seiten verschieden berechnet | Regeltests: `public/kompetenzen.js` läuft ohne Browser, die Regel steht nur dort | CI | `test/oberflaeche.test.ts` |
| Klasse sieht Themen oder Semester der falschen Stundentafel | Regeltests der Tafeln; API-Test: Tafel ist Pflicht, bleibt gespeichert, nie zwei pro Klasse | CI | `test/stundentafeln.test.ts`, `test/app.test.ts` |
| Schemaänderung beschädigt bestehende Daten | Migrationstest: Daten im alten Aufbau anlegen, App-Start ausführen, Einschätzungen vergleichen (Datei und Postgres) | CI | `test/app.test.ts` |
| Falsche oder unbefugte Änderungen an Kompetenzen; Einschätzungen gehen beim Entfernen verloren | API-Tests: Anmeldung, Prüfung der Angaben, ändern, zurücksetzen, entfernen, wieder aufnehmen, hinzufügen | CI | `test/app.test.ts` |
| Datenverlust: Sicherung fehlt, löscht zu viel oder wird versehentlich eingespielt | Skripttests mit Ersatzprogrammen; voller Rundlauf (sichern, leeren, zurückspielen) mit echter Datenbank von Hand, zuletzt am 30.12.2026 lokal mit Postgres 16 | CI, Rundlauf von Hand | `test/sicherung.test.ts` |
| Fehler in den Browser-Skripten | ESLint für `public/*.js` | CI | `eslint.config.js` |
| Typfehler im Server | TypeScript strict im Build | CI | `tsconfig.json` |
| Hauptabläufe im Browser brechen (Anmeldung, Links erzeugen, Einschätzen, Namensliste, Klassenüberblick) | Browser-Rauchtest, 1280 und 390 px | **zurückgestellt**, bis dahin Browserprüfung von Hand; siehe unten | – |
| Aussehen, Verständlichkeit, Druck der Linkzettel | Browserprüfung von Hand (U1, U2, …) | Staging | `docs/tests/` |

## Regeln, die ein Test festhält

| Regel (Entscheid Betreiber) | Test |
|---|---|
| Der Server kennt keine Namen, nur Klasse, Code und Einschätzungen | «Klassenüberblick enthält Codes und Einschätzungen, keine Namen» |
| Themen-IDs, die die Oberfläche fest nennt, existieren in `data/kompetenzen.json` | `test/kompetenzen.test.ts` |
| Status: on track, off track, noch offen; ohne gewähltes Thema kein Status; beide Seiten nutzen dieselbe Regel | «Status «on track»» in `test/oberflaeche.test.ts` |
| Stufen B, S, E, Ü mit gleichen Namen in Liste und Oberfläche, je mit Erklärung; S1 bis S7 erscheinen als Ü1 bis Ü7 | «Stufen» in `test/oberflaeche.test.ts` |
| Schülerseite ohne «Mit GymiMate üben», Nachweis und Arbeiten ausserhalb des Zimmers | «Texte der Schülerseite» in `test/oberflaeche.test.ts` |
| Alte Stundentafel: Themen und Semester, K18 beim Schalenmodell, keine Organische Chemie; neue Tafel unverändert | `test/stundentafeln.test.ts` |
| Eine Klasse hat genau eine Stundentafel; bestehende Klassen gelten als «neu» | «Stundentafel pro Klasse …» und «Migration …» in `test/app.test.ts` |
| Kompetenzen bearbeitet nur die Lehrperson; entfernen löscht keine Einschätzungen; eigene IDs (N1, …) nie doppelt | «Kompetenzen bearbeiten: …» in `test/app.test.ts`; N-IDs reserviert in `test/kompetenzen.test.ts` |
| Sicherungen bleiben 30 Tage; Zurückspielen nur mit Bestätigung | `test/sicherung.test.ts` |
| Getestet wird auch gegen Postgres (dieselbe Datenbankart wie Production) | Suite «Postgres» in `test/app.test.ts`; in der CI Pflicht |

## Browser-Rauchtests

Status: **zurückgestellt am 09.12.2026 (Entscheid Betreiber).** Wieder vorschlagen nach
dem ersten Einsatz mit einer Klasse oder vor dem nächsten grösseren Feature an der
Oberfläche, je nachdem, was zuerst eintritt.

Die Oberfläche hat echte Abläufe, und ein Teil davon läuft nur im Browser (Namensliste aus
der CSV, Linkzettel). Diese Teile prüft heute kein automatischer Test. Vorschlag nach dem
Baustein `bausteine/browser-rauchtest/` der Projektvorlage (Playwright, `make test-e2e`,
Teil des Pflichtchecks `test`):

1. Lehrperson meldet sich an, erzeugt eine Klasse mit 3 Links (1280 px).
2. SchülerIn öffnet einen Link, setzt eine Einschätzung, lädt neu, sie bleibt (390 px).
3. Lehrperson lädt eine Namensliste und sieht im Klassenüberblick Name und Einschätzung (1280 px).
4. Keine Seite scrollt waagrecht, keine JavaScript-Fehler.

## Bewusst nicht getestet

- Farben, Abstände, Schrift: Browserprüfung von Hand.
- Druckbild der Linkzettel: Browserprüfung von Hand.
