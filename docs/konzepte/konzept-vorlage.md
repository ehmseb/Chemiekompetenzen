# Konzept: <Titel>

Stand: <TT.MM.JJJJ> · Stufe: <0–3>

## Ziel
<Was soll nach der Umsetzung möglich sein, für wen (SchülerInnen, Lehrperson)?>

## Entscheide des Betreibers
- <Entscheid, Datum>

## Betroffene Teile
- Dateien: <src/…, public/…, data/kompetenzen.json>
- Angaben, die im Server und in der Oberfläche stehen: <…> → Test, der sie gleich hält
- Datenschutz: <Bleiben Namen im Browser? Kommt eine neue Angabe auf den Server?>

## Regeln als Tests (vor dem Code schreiben, in `docs/tests/teststrategie.md` nachführen)
| Regel | Test | Datei |
|---|---|---|
| <Grundkompetenz-IDs der Oberfläche existieren als Themen> | <jede ID aus GRUND steht in kompetenzen.json> | <test/kompetenzen.test.ts> |

## Browserprüfung nach dem Merge auf Staging
| Nr. | Seite und Weg | Breite | Erwartet |
|---|---|---|---|
| U1 | <…> | 1280 | <…> |
| U2 | <…> | 390 | <…> |

## Offene Fragen
- <…>
