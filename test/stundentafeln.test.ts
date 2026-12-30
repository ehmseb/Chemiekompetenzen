import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { KOMPETENZEN_PFAD, STUNDENTAFELN } from "../src/kompetenzen.js";

// Regeln (Entscheide Betreiber, 30.12.2026): docs/konzepte/stundentafeln.md

type Liste = { TOPICS: { id: string; name: string; sem: number }[]; COMPS: { id: string; topic: string }[] };
const datei = path.resolve(path.dirname(KOMPETENZEN_PFAD), "../public/kompetenzen.js");
const ui = vm.runInNewContext(readFileSync(datei, "utf8") + "\n;({ formeListe, statusFuer })", {}) as {
  formeListe(d: unknown, tafel: string): Liste;
  statusFuer(l: Liste, thema: string, wert: (id: string) => number | null): { basis: { id: string }[] };
};
const daten = JSON.parse(readFileSync(KOMPETENZEN_PFAD, "utf8"));
const alt = ui.formeListe(daten, "alt"), neu = ui.formeListe(daten, "neu");
const ids = (l: Liste, thema: string) => Array.from(l.COMPS.filter((c) => c.topic === thema), (c) => c.id);

describe("Stundentafeln", () => {
  test("Server und Kompetenzliste kennen «neu» und «alt»", () => {
    assert.deepEqual([...STUNDENTAFELN].sort(), ["alt", "neu"]);
    assert.throws(() => ui.formeListe(daten, "gibtsnicht"));
  });
  test("alte Stundentafel: Themen und Semester", () => {
    assert.deepEqual(Array.from(alt.TOPICS, (t) => `${t.sem} ${t.name}`), [
      "1 Stoffe und ihre Eigenschaften", "1 Gemische und Trennmethoden", "1 Chemische Reaktion",
      "1 Periodensystem", "1 Atombau",
      "2 Stöchiometrie", "2 Atombau, Schalenmodell und Crashkurs Bindung",
      "3 Salze", "3 Metalle", "3 Moleküle",
      "4 Thermodynamik", "4 Reaktionsgeschwindigkeit",
      "5 Chemisches Gleichgewicht", "5 Säure-Base", "5 Redox",
      "0 Selbstorganisiert lernen",
    ]);
  });
  test("alte Stundentafel: K18 beim Schalenmodell, keine Organische Chemie, 73 Kompetenzen", () => {
    assert.deepEqual(ids(alt, "atom1"), ["K17", "K61"]);
    assert.deepEqual(ids(alt, "schalen"), ["K24", "K25", "K26", "K18"]);
    assert.deepEqual(ids(alt, "oc"), []);
    assert.equal(alt.COMPS.length, 73);
  });
  test("der Status richtet sich nach der Tafel", () => {
    const basis = (l: Liste, t: string) => Array.from(ui.statusFuer(l, t, () => 1).basis, (c) => c.id);
    assert.deepEqual(basis(alt, "stoech"), ["K17", "K19", "K21", "K22"]);
    assert.deepEqual(basis(alt, "thermo"), ["K34", "K40"]);
    assert.deepEqual(basis(neu, "stoech"), ["K17", "K18", "K19", "K21", "K22"]);
  });
  test("neue Stundentafel unverändert", () => {
    assert.deepEqual(Array.from(neu.TOPICS, (t) => [t.id, t.name, t.sem]),
      daten.themen.map((t: { id: string; name: string; semester: number | null }) => [t.id, t.name, t.semester ?? 0]));
    assert.deepEqual(ids(neu, "atom1"), ["K17", "K61", "K18"]);
    assert.equal(neu.COMPS.length, 88);
  });
});
