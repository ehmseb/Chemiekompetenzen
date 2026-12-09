// Lädt die Kompetenzliste und bringt sie in die Form, die beide Seiten nutzen.
// Wird von schueler.js und lehrperson.js eingebunden.
"use strict";
// Themen-IDs der Grundkompetenzen. Jede ID muss als Thema in data/kompetenzen.json stehen,
// sonst fehlt das Thema still in der Ansicht. test/kompetenzen.test.ts hält das fest.
const GRUND = ["reaktion", "pse", "atom1", "stoech", "schalen"];
const LBL = ["kann ich noch nicht", "gut genug", "besonders gut"];
const STUFE = { B: "Basis", G: "Grundanspruch", E: "Erweiterung", S: "überfachlich" };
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
async function ladeKompetenzen() {
  const r = await fetch("/kompetenzen.json");
  if (!r.ok) throw new Error("Kompetenzliste nicht gefunden");
  const d = await r.json();
  const TOPICS = d.themen.map(t => ({ id: t.id, name: t.name, sem: t.semester || 0 }));
  const COMPS = d.kompetenzen.map(k => ({
    id: k.id, t: k.formulierung.replace(/^Ich kann\s+/, ""), s: k.stufe, topic: k.thema_id,
    proof: k.nachweis || "", ext: k.fuer_schnelle || ""
  }));
  return { TOPICS, COMPS };
}
