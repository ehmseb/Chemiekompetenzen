# Konzept: Kompetenzen auf der Lehrpersonenseite bearbeiten

Stand: 30.12.2026 · Stufe: 3

## Ziel
Die Lehrperson ergänzt, ändert und entfernt Kompetenzen selbst und stuft sie um (Basis,
Standard, Erweiterung), ohne dass jemand den Code anfasst.

## Entscheide des Betreibers
- 30.12.2026: Hinzufügen, Entfernen, Text und Stufe ändern auf der Lehrpersonenseite.

## Umsetzung
- `data/kompetenzen.json` bleibt die Grundliste. In der Datenbank stehen nur die **Anpassungen**
  dazu (Tabelle `kompetenz_anpassungen`). Server und Seiten arbeiten mit beidem zusammen.
  So bleibt die Grundliste geprüft und versioniert, und jede Änderung lässt sich zurücknehmen.
- Eigene Kompetenzen bekommen die IDs N1, N2, … Eine Nummer wird nie zweimal vergeben, und die
  Grundliste verwendet nie eine ID mit N.
- **Entfernen heisst ausblenden:** Die Kompetenz verschwindet auf allen Seiten und zählt nicht
  mehr für den Status. Gespeicherte Einschätzungen bleiben und sind nach «Wieder aufnehmen»
  wieder da.
- Nach einer Textänderung bleiben die Einschätzungen stehen. Bei neuem Sinn besser entfernen
  und neu hinzufügen; die Seite weist darauf hin.
- Änderungen gelten für alle Klassen und beide Stundentafeln, sofern es das Thema dort gibt.
- Überfachliche Kompetenzen haben immer die Stufe Überfachlich, alle anderen B, S oder E.
- Themen und Semester lassen sich hier nicht ändern.

## Betroffene Teile
- Dateien: `src/kompetenzen.ts`, `src/store.ts`, `src/app.ts`, `public/lehrperson.*`,
  `public/schueler.js`
- Datenschutz: Neu kommen Texte von Kompetenzen auf den Server. Das Feld weist darauf hin,
  dass keine Namen hineingehören.
- Migration: neue Tabelle, die App legt sie beim Start an. Bestehende Tabellen bleiben gleich.

## Regeln als Tests (in `docs/tests/teststrategie.md` nachgeführt)
| Regel | Test | Datei |
|---|---|---|
| Nur die angemeldete Lehrperson ändert Kompetenzen | «Kompetenzen bearbeiten: nur angemeldet» | `test/app.test.ts` |
| Ungültige Texte, Stufen, Themen und IDs werden abgelehnt | «… ungültige Angaben» | `test/app.test.ts` |
| Ändern wirkt in der Liste, Zurücksetzen löscht die Anpassung | «… ändern und zurücksetzen» | `test/app.test.ts` |
| Entfernen blendet aus, Einschätzungen bleiben | «… entfernen und wieder aufnehmen» | `test/app.test.ts` |
| Eigene Kompetenz: einschätzbar, Nummer nie doppelt | «… hinzufügen» | `test/app.test.ts` |
| Die Grundliste verwendet keine N-IDs | «IDs mit N sind für eigene Kompetenzen reserviert» | `test/kompetenzen.test.ts` |

## Browserprüfung
| Nr. | Seite und Weg | Breite | Erwartet |
|---|---|---|---|
| U11 | `/lehrperson`, «Kompetenzen bearbeiten», Metalle, K30 auf Basis stellen | 1280 | gespeichert; K30 zählt im Überblick für den Status |
| U12 | Kompetenz hinzufügen, Schülerlink öffnen | 390 | N1 erscheint im Thema und lässt sich einschätzen |
| U13 | Kompetenz entfernen und wieder aufnehmen | 1280 | verschwindet und kommt mit den Einschätzungen zurück |

## Offene Fragen
- keine
