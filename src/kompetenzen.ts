import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

/** Pfad zur Kompetenzliste. Sie ist die einzige Quelle für Themen und Kompetenzen. */
export const KOMPETENZEN_PFAD = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../data/kompetenzen.json",
);

type Kompetenzliste = { kompetenzen: { id: string }[] };

const liste = JSON.parse(readFileSync(KOMPETENZEN_PFAD, "utf8")) as Kompetenzliste;

/** Alle gültigen Kompetenz-IDs (K1 … K81, S1 … S4). */
export const KOMPETENZ_IDS: ReadonlySet<string> = new Set(liste.kompetenzen.map((k) => k.id));
