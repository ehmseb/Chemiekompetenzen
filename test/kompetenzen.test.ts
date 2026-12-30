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

  // Regel: docs/konzepte/kompetenzen-bearbeiten.md
  test("IDs mit N sind für eigene Kompetenzen der Lehrperson reserviert", () => {
    assert.deepEqual(liste.kompetenzen.filter((k) => /^N\d/.test(k.id)), []);
  });

  test("jede Kompetenz gehört zu einem bestehenden Thema", () => {
    assert.deepEqual(liste.kompetenzen.filter((k) => !themenIds.has(k.thema_id)).map((k) => k.id), []);
  });

  // Regel (Entscheid Betreiber, Repetition Klasse 1): Die SOL-Kompetenzen S1 bis S7 existieren
  // und gehören zum Thema «sol». S5 bis S7 ersetzen die Aussagen zur Gruppenarbeit.
  test("die überfachlichen Kompetenzen S1 bis S7 existieren im Thema «sol»", () => {
    const sol = liste.kompetenzen.filter((k) => k.thema_id === "sol").map((k) => k.id);
    assert.deepEqual(sol, ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]);
  });
});
