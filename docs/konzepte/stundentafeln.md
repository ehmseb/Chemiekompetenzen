# Konzept: Alte und neue Stundentafel

Stand: 30.12.2026 · Stufe: 3

## Ziel
Die Lehrperson gibt beim Erzeugen einer Klasse an, nach welcher Stundentafel sie unterrichtet
wird. SchülerInnen und Klassenüberblick zeigen Themen, Semester und Status passend dazu.

## Entscheide des Betreibers
- 30.12.2026: Zwei Versionen; die Tafel wird beim Erzeugen der Klasse gewählt, ohne Vorauswahl.
- 30.12.2026: Alte Stundentafel:

| Semester | Themen |
|---|---|
| 1 | Stoffe, Gemische, Chemische Reaktion, Periodensystem, Atombau (ohne K18) |
| 2 | Stöchiometrie, Atombau, Schalenmodell und Crashkurs Bindung (mit K18) |
| 3 | Salze, Metalle, Moleküle |
| 4 | Thermodynamik, Reaktionsgeschwindigkeit |
| 5 | Chemisches Gleichgewicht, Säure-Base, Redox |

- Organische Chemie fällt in der alten Tafel weg. Überfachliches bleibt.
- Bestehende Klassen gelten als neue Stundentafel. Weitere Links für eine Klasse übernehmen
  deren Tafel; eine Klasse hat nie zwei Tafeln.

## Betroffene Teile
- Dateien: `data/kompetenzen.json` (Abschnitt `stundentafeln`), `src/kompetenzen.ts`,
  `src/store.ts`, `src/app.ts`, `public/kompetenzen.js`, beide Seiten.
- Angaben, die im Server und in der Oberfläche stehen: Die Tafeln stehen nur in
  `data/kompetenzen.json`; Server und Oberfläche lesen sie dort.
- Kompetenz-IDs bleiben unverändert, gespeicherte Einschätzungen bleiben gültig.
- Datenschutz: Neu auf dem Server ist nur die Tafel pro Code (`alt` oder `neu`), keine Namen.

## Migration
Neue Spalte `personen.stundentafel` mit Standardwert `neu`; die App legt sie beim Start an.
Die bisherige Version der App läuft auch mit der neuen Spalte, ein Zurück ist also möglich.
Sicherung und Prüfung nach `docs/deployment-workflow.md`.

## Regeln als Tests (in `docs/tests/teststrategie.md` nachgeführt)
| Regel | Test | Datei |
|---|---|---|
| Themen, Reihenfolge und Semester der alten Tafel | «alte Stundentafel: Themen und Semester» | `test/stundentafeln.test.ts` |
| K18 beim Schalenmodell, keine Organische Chemie, 73 Kompetenzen | «alte Stundentafel: K18 …» | `test/stundentafeln.test.ts` |
| Die neue Tafel bleibt, wie sie war | «neue Stundentafel unverändert» | `test/stundentafeln.test.ts` |
| Neue Klasse nur mit Tafel, Tafel bleibt gespeichert, keine zweite Tafel pro Klasse | «Stundentafel pro Klasse» | `test/app.test.ts` |
| Bestehende Daten gelten als neue Tafel, Einschätzungen bleiben | «Migration» | `test/app.test.ts` |

## Browserprüfung nach dem Merge auf Staging
| Nr. | Seite und Weg | Breite | Erwartet |
|---|---|---|---|
| U8 | `/lehrperson`, «Neue Links erzeugen» ohne Tafel, dann mit «Alte Stundentafel» | 1280 | ohne Tafel nicht möglich; danach steht die Tafel bei der Klasse |
| U9 | Link dieser Klasse, Themenauswahl und Semesterfilter | 390 | Tabelle oben, 5 Semester, keine Organische Chemie |
| U10 | `/lehrperson`, zwischen Klassen beider Tafeln wechseln | 1280 | Themenliste wechselt mit |

## Offene Fragen
- In der alten Tafel kommt das Aufstellen von Formeln (K18) nach den Reaktionsgleichungen (K19).
  So belassen, dem Betreiber genannt.
