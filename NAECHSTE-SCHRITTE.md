# Nächste Schritte

Stand: 30.12.2026. Nur aktuell notwendige Schritte. Erledigtes wird gelöscht.
Übersicht aller Dokumente: [`docs/README.md`](docs/README.md).

## 1. Betreiber

Stand Hosting: Production läuft (Release vom 30.12.2026, Healthcheck antwortet, Browserprüfung
der neuen Teile offen). Production deployt erst nach grüner CI.

- [ ] Browserprüfung auf Production mit einer Testklasse (Entscheid 30.12.2026: ohne Staging,
      solange keine SchülerInnen mit der App arbeiten). Vorher Seiten hart neu laden:
  - U1: `/lehrperson`, anmelden, Klasse mit 3 Links erzeugen, 1280 px → CSV wird heruntergeladen, Klasse erscheint.
  - U2: einen der Links öffnen, 390 px → Kompetenzen nach Themen, Einschätzung setzen bleibt nach Neuladen.
  - U3: `/lehrperson`, Klassenüberblick der Klasse, 1280 px → Einschätzung aus U2 sichtbar; Linkzettel mit QR-Code druckbar.
  - U4: einen SchülerInnen-Link öffnen, 390 px, Filter «Überfachlich» → Ü1 bis Ü7 erscheinen, Ü1 mit «Unklarheiten zum Auftrag klären».
  - U5: SchülerInnen-Link, 390 px → oben «Woran arbeitet ihr gerade im Unterricht?» ohne Vorauswahl; nach der Wahl erscheint der Status und wechselt mit den Einschätzungen (noch offen, off track, on track).
  - U6: gleiche Seite, Abschnitt «Kompetenzen» → vier Stufen erklärt, kein «Mit GymiMate üben», kein Nachweis.
  - U7: `/lehrperson`, 1280 px → Spalte «Status» zeigt für dieselbe SchülerIn und dasselbe Thema denselben Status.
  - U8: `/lehrperson`, «Neue Links erzeugen», 1280 px → ohne Stundentafel nicht möglich; danach steht die Tafel bei der Klasse.
  - U9: Link einer Klasse mit alter Tafel, 390 px → 5 Semester, keine Organische Chemie, Crashkurs beim Schalenmodell im 2. Semester.
  - U10: `/lehrperson`, zwischen Klassen beider Tafeln wechseln, 1280 px → Themenliste wechselt mit.
  - U11: `/lehrperson`, «Kompetenzen bearbeiten», Metalle, K30 auf Basis stellen, 1280 px → gespeichert, zählt im Überblick für den Status.
  - U12: Kompetenz hinzufügen, dann Schülerlink, 390 px → N1 erscheint im Thema und lässt sich einschätzen.
  - U13: Kompetenz entfernen und wieder aufnehmen, 1280 px → verschwindet und kommt mit den Einschätzungen zurück.
- [ ] Am 31.12.2026 kontrollieren, ob die erste nächtliche Sicherung im Speicher liegt (der Lauf von
      Hand am 30.12.2026 hat geklappt; Zurückspielen ist nur lokal geprüft).
- [ ] Bevor echte Klassen damit arbeiten: Staging-Umgebung einrichten nach
      [`docs/deployment-workflow.md`](docs/deployment-workflow.md#hosting), Abschnitt «Hosting».
- [ ] Bei Metallen, Molekülen und Gleichgewicht zählt nur je eine Basis-Kompetenz für den Status.
      Der Betreiber kann das unter «Kompetenzen bearbeiten» selbst ändern.

## 2. Wartet auf Antwort von aussen

## 3. Agenten auf Auftrag

- [ ] Ein Passwort für alle Lehrpersonen; mehrere Lehrpersonen mit eigenen Klassen gibt es noch nicht.
- [ ] Aktuelles Thema für den Status wählt jede SchülerIn selbst; später ev. pro Klasse festlegen.
- [ ] Browser-Rauchtests erneut vorschlagen nach dem ersten Einsatz mit einer Klasse oder vor
      dem nächsten grösseren Feature an der Oberfläche
      ([`docs/tests/teststrategie.md`](docs/tests/teststrategie.md#browser-rauchtests)).
