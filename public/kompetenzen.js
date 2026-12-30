// Lädt die Kompetenzliste und bringt sie in die Form, die beide Seiten nutzen.
// Wird von schueler.js und lehrperson.js eingebunden.
"use strict";
// Themen-IDs der Grundkompetenzen. Jede ID muss als Thema in data/kompetenzen.json stehen,
// sonst fehlt das Thema still in der Ansicht. test/kompetenzen.test.ts hält das fest.
const GRUND = ["reaktion", "pse", "atom1", "stoech", "schalen"];
const LBL = ["kann ich noch nicht", "gut genug", "besonders gut"];
// Gleich wie «stufen» in data/kompetenzen.json. test/oberflaeche.test.ts hält das fest.
const STUFE = { B: "Basis", S: "Standard", E: "Erweiterung", Ü: "Überfachlich" };
const STUFE_HILFE = {
  B: "Das brauchst du, um im nächsten Thema mitzukommen. Zählt für deinen Status.",
  S: "Das sollst du am Ende des Themas können.",
  E: "Für dich, wenn du schon weiter bist.",
  Ü: "Das hilft dir beim selbstständigen Lernen in allen Themen."
};
// Überfachliche Kompetenzen heissen in der Anzeige Ü1, Ü2, …, gespeichert bleibt S1, S2, …:
// Die gespeicherten Einschätzungen hängen an dieser ID.
const anzeigeId = id => id.replace(/^S(?=\d)/, "Ü");
const PILL = { on: "yes", off: "no", offen: "open" };
const semOf = t => t.sem || 0;
const semLabel = t => t.sem ? `${t.sem}. Semester` : "alle Semester";
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function toast(msg) { const t = document.getElementById("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 2600); }
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) { } ta.remove();
    toast(ok ? msg : "Kopieren ging nicht. Bitte Text markieren und kopieren.");
  }
}
// Statusregel, die einzige Stelle für beide Seiten. Es zählen die Basis-Kompetenzen im aktuellen
// und im vorherigen Thema. wert(id) gibt 0, 1, 2 oder nichts (noch nicht eingeschätzt).
// Ohne Thema oder ohne Basis-Kompetenzen: null.
function statusFuer({ TOPICS, COMPS }, thema, wert) {
  const folge = TOPICS.filter(t => t.id !== "sol");
  const i = folge.findIndex(t => t.id === thema);
  if (i < 0) return null;
  const themen = folge.slice(Math.max(0, i - 1), i + 1).map(t => t.id);
  const basis = themen.flatMap(id => COMPS.filter(c => c.topic === id && c.s === "B"));
  if (!basis.length) return null;
  const nochNicht = basis.filter(c => wert(c.id) === 0);
  const offen = basis.filter(c => wert(c.id) == null);
  const s = nochNicht.length ? { id: "off", name: "off track" }
    : offen.length ? { id: "offen", name: "noch offen" } : { id: "on", name: "on track" };
  return { ...s, basis, nochNicht, offen, fehlt: basis.filter(c => !(wert(c.id) >= 1)) };
}
// Gibt die ganze Liste zurück; formeListe macht daraus die Ansicht für eine Stundentafel.
async function ladeKompetenzen() {
  const r = await fetch("/kompetenzen.json");
  if (!r.ok) throw new Error("Kompetenzliste nicht gefunden");
  return r.json();
}
// Eine Tafel ohne eigene «themen» übernimmt die Liste, wie sie ist. Sonst gelten nur ihre Themen,
// in ihrer Reihenfolge; verschobene Kompetenzen stehen am Schluss des neuen Themas.
function formeListe(d, tafel) {
  const st = d.stundentafeln[tafel];
  if (!st) throw new Error("Unbekannte Stundentafel: " + tafel);
  const themen = st.themen ? st.themen.map(t => ({ ...d.themen.find(x => x.id === t.id), ...t })) : d.themen;
  const TOPICS = themen.map(t => ({ id: t.id, name: t.name, sem: t.semester || 0 }));
  const neuesThema = st.verschoben || {};
  const kompetenzen = [...d.kompetenzen.filter(k => !neuesThema[k.id]),
    ...d.kompetenzen.filter(k => neuesThema[k.id]).map(k => ({ ...k, thema_id: neuesThema[k.id] }))]
    .filter(k => themen.some(t => t.id === k.thema_id));
  const COMPS = kompetenzen.map(k => ({
    id: k.id, t: k.formulierung.replace(/^Ich kann\s+/, ""), s: k.stufe, topic: k.thema_id,
    ext: k.fuer_schnelle || ""
  }));
  return { TOPICS, COMPS };
}
