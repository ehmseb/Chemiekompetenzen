import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

/** Pfad zur Kompetenzliste. Sie ist die einzige Quelle für Themen und Kompetenzen. */
export const KOMPETENZEN_PFAD = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../data/kompetenzen.json",
);

interface Kompetenz {
  id: string;
  formulierung: string;
  stufe: string;
  stufe_name: string;
  thema_id: string;
  [feld: string]: unknown;
}
interface Kompetenzliste {
  stufen: Record<string, string>;
  themen: { id: string }[];
  kompetenzen: Kompetenz[];
  stundentafeln: Record<string, unknown>;
}

/**
 * Änderung der Lehrperson an der Grundliste (docs/konzepte/kompetenzen-bearbeiten.md).
 * null heisst: wie in der Grundliste. thema_id ist nur bei eigenen Kompetenzen (N1, N2, …) gesetzt.
 */
export interface Anpassung {
  id: string;
  thema_id: string | null;
  formulierung: string | null;
  stufe: string | null;
  entfernt: boolean;
}

const grundliste = JSON.parse(readFileSync(KOMPETENZEN_PFAD, "utf8")) as Kompetenzliste;
const grund = new Map(grundliste.kompetenzen.map((k) => [k.id, k]));

/** Kürzel der Stundentafeln («neu», «alt»). Themen und Semester dazu stehen in der Kompetenzliste. */
export const STUNDENTAFELN: ReadonlySet<string> = new Set(Object.keys(grundliste.stundentafeln));

/** Alle Kompetenzen samt entfernten, für die Lehrperson. */
export function alleKompetenzen(anpassungen: Anpassung[]) {
  const nachId = new Map(anpassungen.map((a) => [a.id, a]));
  const eigene = anpassungen
    .filter((a) => a.thema_id !== null)
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
    .map((a) => ({ id: a.id, thema_id: a.thema_id as string, formulierung: "", stufe: "", stufe_name: "" }) as Kompetenz);
  return [...grundliste.kompetenzen, ...eigene].map((k) => {
    const a = nachId.get(k.id);
    const stufe = a?.stufe ?? k.stufe;
    return {
      kompetenz: { ...k, formulierung: a?.formulierung ?? k.formulierung, stufe, stufe_name: grundliste.stufen[stufe] } as Kompetenz,
      entfernt: a?.entfernt ?? false,
    };
  });
}

/** Die geltende Liste für beide Seiten, ohne entfernte Kompetenzen. */
export function geltendeListe(anpassungen: Anpassung[]) {
  return { ...grundliste, kompetenzen: alleKompetenzen(anpassungen).filter((x) => !x.entfernt).map((x) => x.kompetenz) };
}

/** Liste zum Bearbeiten: mit entfernten Kompetenzen und dem Original aus der Grundliste. */
export function listeZumBearbeiten(anpassungen: Anpassung[]) {
  return alleKompetenzen(anpassungen).map(({ kompetenz: k, entfernt }) => {
    const o = grund.get(k.id);
    return {
      id: k.id, thema_id: k.thema_id, formulierung: k.formulierung, stufe: k.stufe, entfernt,
      original: o ? { formulierung: o.formulierung, stufe: o.stufe } : null,
    };
  });
}

/** Text einheitlich mit «Ich kann …»; null, wenn er zu kurz oder zu lang ist. */
export function bereinigeFormulierung(t: unknown): string | null {
  if (typeof t !== "string") return null;
  const rest = t.trim().replace(/\s+/g, " ").replace(/^Ich kann(\s+|$)/i, "");
  return rest.length >= 5 && rest.length <= 600 ? `Ich kann ${rest}` : null;
}

export function istThema(id: unknown): id is string {
  return grundliste.themen.some((t) => t.id === id);
}

/** Überfachliches hat immer die Stufe Ü, alle anderen Themen B, S oder E. */
export function istStufeFuer(thema: string, stufe: unknown): stufe is string {
  return typeof stufe === "string" && (thema === "sol" ? stufe === "Ü" : ["B", "S", "E"].includes(stufe));
}

/** Behält nur, was von der Grundliste abweicht; null, wenn nichts abweicht. */
export function alsAnpassung(id: string, neu: { formulierung: string; stufe: string; entfernt: boolean }, thema: string): Anpassung | null {
  const o = grund.get(id);
  if (!o) return { id, thema_id: thema, ...neu };
  const a: Anpassung = {
    id, thema_id: null, entfernt: neu.entfernt,
    formulierung: neu.formulierung === o.formulierung ? null : neu.formulierung,
    stufe: neu.stufe === o.stufe ? null : neu.stufe,
  };
  return a.formulierung === null && a.stufe === null && !a.entfernt ? null : a;
}
