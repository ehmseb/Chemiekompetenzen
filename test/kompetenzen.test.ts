import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { KOMPETENZEN_PFAD } from "../src/kompetenzen.js";

// Regel (Entscheid Betreiber): Themen-IDs, die die Oberfläche fest nennt, müssen in
// data/kompetenzen.json existieren. Sonst verschwindet ein Thema still aus der Ansicht.

const liste = JSON.parse(readFileSync(KOMPETENZEN_PFAD, "utf8")) as {
  themen: { id: string }[];
  kompetenzen: { id: string; thema_id: string }[];
};
const themenIds = new Set(liste.themen.map((t) => t.id));

/** Liest GRUND aus public/kompetenzen.js, ohne den Browser-Code auszuführen. */
function grundAusOberflaeche(): string[] {
  const datei = path.resolve(path.dirname(KOMPETENZEN_PFAD), "../public/kompetenzen.js");
  // Array.from: Das Array stammt aus einem anderen Kontext und wird hierher kopiert.
  return Array.from(vm.runInNewContext(readFileSync(datei, "utf8") + "\n;GRUND", {}) as string[]);
}

describe("Kompetenzliste und Oberfläche", () => {
  test("jede Grundkompetenz-ID aus public/kompetenzen.js ist ein Thema", () => {
    const grund = grundAusOberflaeche();
    assert.ok(grund.length > 0);
    assert.deepEqual(grund.filter((id) => !themenIds.has(id)), []);
  });

  test("das Thema «sol» (überfachlich), das die Oberfläche fest nennt, existiert", () => {
    assert.ok(themenIds.has("sol"));
  });

  test("jede Kompetenz gehört zu einem bestehenden Thema", () => {
    assert.deepEqual(liste.kompetenzen.filter((k) => !themenIds.has(k.thema_id)).map((k) => k.id), []);
  });
});
