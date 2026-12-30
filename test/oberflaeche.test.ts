import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { KOMPETENZEN_PFAD } from "../src/kompetenzen.js";

// Regeln (Entscheide Betreiber, 30.12.2026) zu Status, Stufen und Texten der Oberfläche.

const PUBLIC = path.resolve(path.dirname(KOMPETENZEN_PFAD), "../public");
const lies = (datei: string) => readFileSync(path.join(PUBLIC, datei), "utf8");
const liste = JSON.parse(readFileSync(KOMPETENZEN_PFAD, "utf8"));

type Status = { id: string; name: string; basis: { id: string }[]; fehlt: { id: string }[] };
interface Oberflaeche {
  STUFE: Record<string, string>;
  STUFE_HILFE: Record<string, string>;
  anzeigeId(id: string): string;
  formeListe(d: unknown, tafel: string): { TOPICS: { id: string }[]; COMPS: { id: string; s: string; topic: string }[] };
  statusFuer(l: unknown, thema: string, wert: (id: string) => number | null | undefined): Status | null;
}
/** Führt public/kompetenzen.js ohne Browser aus. Die Datei greift beim Laden nicht auf die Seite zu. */
const ui = vm.runInNewContext(
  lies("kompetenzen.js") + "\n;({ STUFE, STUFE_HILFE, anzeigeId, formeListe, statusFuer })",
  {},
) as Oberflaeche;
const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe("Status «on track»", () => {
  const l = ui.formeListe(liste, "neu");
  // Stöchiometrie: Basis dort und im vorherigen Thema (Atombau)
  const basis = ["K17", "K18", "K19", "K21", "K22"];
  const status = (werte: Record<string, number>) => ui.statusFuer(l, "stoech", (id) => werte[id]);
  const alle = (v: number) => Object.fromEntries(basis.map((id) => [id, v]));

  test("ohne gewähltes Thema gibt es keinen Status", () => {
    assert.equal(ui.statusFuer(l, "", () => 2), null);
  });
  test("es zählen die Basis-Kompetenzen im aktuellen und im vorherigen Thema", () => {
    assert.deepEqual(kopie(status({})!.basis.map((c) => c.id)), basis);
  });
  test("on track: alle mindestens «gut genug»", () => {
    assert.equal(status(alle(1))!.name, "on track");
    assert.equal(status({ ...alle(2), K20: 0 })!.name, "on track");
  });
  test("off track: mindestens eine «kann ich noch nicht»", () => {
    assert.equal(status({ ...alle(1), K19: 0 })!.name, "off track");
    assert.equal(status({ K19: 0 })!.name, "off track");
  });
  test("noch offen: nur Einschätzungen fehlen", () => {
    assert.equal(status({})!.name, "noch offen");
    const s = status({ K17: 1, K18: 1, K19: 2, K21: 1 })!;
    assert.equal(s.name, "noch offen");
    assert.deepEqual(kopie(s.fehlt.map((c) => c.id)), ["K22"]);
  });
  test("beide Seiten nutzen dieselbe Regel", () => {
    for (const d of ["schueler.js", "lehrperson.js"]) {
      assert.match(lies(d), /statusFuer\(/, d);
      assert.doesNotMatch(lies(d), /=== "B"/, `${d} rechnet den Status selbst`);
    }
  });
});

describe("Stufen", () => {
  test("Buchstaben und Namen sind in Kompetenzliste und Oberfläche gleich", () => {
    assert.deepEqual(kopie(ui.STUFE), { B: "Basis", S: "Standard", E: "Erweiterung", Ü: "Überfachlich" });
    assert.deepEqual(kopie(ui.STUFE), liste.stufen);
    for (const k of liste.kompetenzen) assert.equal(k.stufe_name, liste.stufen[k.stufe], k.id);
  });
  test("jede Stufe hat eine Erklärung, und die SchülerInnen sehen sie", () => {
    assert.deepEqual(Object.keys(ui.STUFE_HILFE), Object.keys(ui.STUFE));
    for (const t of Object.values(ui.STUFE_HILFE)) assert.ok(t.length > 10);
    assert.match(lies("schueler.js"), /STUFE_HILFE/);
  });
  test("S1 bis S7 heissen in der Anzeige Ü1 bis Ü7, gespeichert bleibt S1 bis S7", () => {
    const sol = liste.kompetenzen.filter((k: { thema_id: string }) => k.thema_id === "sol");
    assert.deepEqual(sol.map((k: { id: string }) => ui.anzeigeId(k.id)), ["Ü1", "Ü2", "Ü3", "Ü4", "Ü5", "Ü6", "Ü7"]);
    assert.deepEqual(sol.map((k: { id: string }) => k.id), ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]);
    assert.ok(sol.every((k: { stufe: string }) => k.stufe === "Ü"));
    assert.equal(ui.anzeigeId("K18"), "K18");
  });
});

describe("Texte der Schülerseite", () => {
  test("kein GymiMate, kein Nachweis, kein Arbeiten ausserhalb des Zimmers", () => {
    for (const d of ["schueler.html", "schueler.js", "kompetenzen.js"]) {
      assert.doesNotMatch(lies(d), /üben mit gymimate|mit gymimate|nachweis|ausserhalb des zimmers/i, d);
    }
  });
  test("der Begriff «Pionierstatus» kommt nirgends mehr vor", () => {
    for (const d of ["schueler.html", "schueler.js", "lehrperson.html", "lehrperson.js", "kompetenzen.js"]) {
      assert.doesNotMatch(lies(d), /pionier|pioneer|grundanspruch/i, d);
    }
  });
});
