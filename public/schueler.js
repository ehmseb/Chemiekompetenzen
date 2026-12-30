// Seite der SchülerInnen: /k/<code>. Der Code ist das einzige Merkmal, kein Name.
"use strict";
(async function () {
  const CODE = decodeURIComponent(location.pathname.split("/").filter(Boolean)[1] || "");
  const API = "/api/sus/" + encodeURIComponent(CODE);
  const THEMA_KEY = "kr-aktuelles-thema-" + CODE; // pro Link, falls sich mehrere ein Gerät teilen
  const $ = id => document.getElementById(id);

  function fehlerSeite(text) {
    document.querySelectorAll(".section").forEach(s => s.hidden = true);
    const d = $("demo"); d.className = "notice warn"; d.textContent = text;
  }

  let TOPICS, COMPS, state = {};
  try {
    const liste = await ladeKompetenzen();
    const r = await fetch(API);
    if (r.status === 404) return fehlerSeite("Diesen Link gibt es nicht. Prüfe, ob du ihn vollständig kopiert hast, oder frag deine Lehrperson.");
    if (r.status === 429) return fehlerSeite("Zu viele Versuche. Bitte warte ein paar Minuten.");
    if (!r.ok) throw new Error(String(r.status));
    const p = await r.json();
    state = p.einschaetzungen || {};
    ({ TOPICS, COMPS } = formeListe(liste, p.stundentafel));
  } catch (e) {
    return fehlerSeite("Das Kompetenzraster konnte nicht geladen werden. Bitte lade die Seite neu.");
  }

  const byTopic = id => COMPS.filter(c => c.topic === id);
  const topicOf = id => TOPICS.find(t => t.id === id);
  const areaOf = t => t.id === "sol" ? "sol" : GRUND.includes(t.id) ? "grund" : "thema";
  const AREAS = [
    { id: "grund", name: "Grundkompetenzen", help: "Chemische Reaktion, Periodensystem, Atombau, Formelsprache, Reaktionsgleichungen und Stöchiometrie. Sie tragen alle Themen und kommen in den Wiederholungslektionen jedes Semester wieder dran." },
    { id: "thema", name: "Themenspezifische Kompetenzen", help: "Geordnet nach Semester." },
    { id: "sol", name: "Überfachliche Kompetenzen", help: "Für alle Phasen, in denen du selbstorganisiert lernst." }];
  const topicsIn = a => a === "grund" ? GRUND.map(topicOf).filter(Boolean) : TOPICS.filter(t => areaOf(t) === a);

  async function speichere(id, v) {
    const vorher = state[id];
    if (v === undefined) delete state[id]; else state[id] = v;
    renderAll(true);
    try {
      const r = await fetch(API + "/" + encodeURIComponent(id), {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stufe: v === undefined ? null : v })
      });
      if (!r.ok) throw new Error(String(r.status));
    } catch (e) {
      if (vorher === undefined) delete state[id]; else state[id] = vorher;
      renderAll(true);
      toast("Nicht gespeichert. Bitte Verbindung prüfen und nochmals klicken.");
    }
  }

  function renderDemo() {
    const d = $("demo");
    const count = COMPS.filter(c => state[c.id] != null).length;
    d.className = "notice";
    d.innerHTML = `<span><strong>Dein Stand:</strong> ${count} von ${COMPS.length} Kompetenzen eingeschätzt. Jede Änderung wird sofort gespeichert.</span>
      <span class="acts"><button class="btn-ghost" id="b-copy">Stand kopieren</button></span>`;
    $("b-copy").onclick = () => {
      const lines = AREAS.flatMap(a => topicsIn(a.id)).map(t => `${t.name}\n` +
        byTopic(t.id).map(c => `  ${anzeigeId(c.id)} [${state[c.id] == null ? "-" : LBL[state[c.id]]}] ${c.t}`).join("\n"));
      copy("Kompetenzraster Chemie\n\n" + lines.join("\n\n"), "Stand kopiert");
    };
  }

  function ovRow(t) {
    const cs = byTopic(t.id); const sem = t.sem ? `<span class="sem">${semOf(t)}. Sem.</span>` : "";
    const n = cs.length || 1, c = [0, 0, 0]; cs.forEach(x => { if (state[x.id] != null) c[state[x.id]]++; });
    const w = v => (v / n * 100).toFixed(1) + "%";
    return `<button class="ov-row" data-jump="${t.id}" aria-label="${esc(t.name)}: ${c[1] + c[2]} von ${cs.length} mindestens gut genug"><span>${sem}${esc(t.name)}</span>
      <div class="bar"><i class="l2" style="width:${w(c[2])}"></i><i class="l1" style="width:${w(c[1])}"></i><i class="l0" style="width:${w(c[0])}"></i></div>
      <span class="ov-num">${c[1] + c[2]}/${cs.length}</span></button>`;
  }
  function renderOverview() {
    const o = $("overview");
    o.innerHTML = AREAS.map(a => `<div class="ov-group"><div class="group-label">${a.name}</div>${topicsIn(a.id).map(ovRow).join("")}</div>`).join("");
    o.querySelectorAll("[data-jump]").forEach(b => b.onclick = () => {
      ["f-area", "f-sem", "f-lvl", "f-st"].forEach(id => $(id).value = "all"); $("f-q").value = ""; renderList();
      $("t-" + b.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // Erster Schritt: Die SchülerIn sagt, bei welchem Thema die Klasse ist. Vorher gibt es keinen Status.
  function renderStatus() {
    const sel = $("st-topic");
    if (!sel.options.length) {
      const opts = TOPICS.filter(t => t.id !== "sol");
      sel.innerHTML = `<option value="">Thema wählen …</option>` + opts.map(t => `<option value="${t.id}">${esc(t.name)} (${semLabel(t)})</option>`).join("");
      let gemerkt = null; try { gemerkt = localStorage.getItem(THEMA_KEY); } catch (e) { }
      sel.value = opts.some(t => t.id === gemerkt) ? gemerkt : "";
      sel.onchange = () => { try { localStorage.setItem(THEMA_KEY, sel.value); } catch (e) { } renderStatus(); };
    }
    const s = statusFuer({ TOPICS, COMPS }, sel.value, id => state[id]);
    const pill = $("st-pill"), text = $("st-text");
    pill.hidden = !s;
    if (!s) { text.textContent = sel.value ? "Für dieses Thema gibt es keine Basis-Kompetenzen und darum keinen Status."
      : "Wähle zuerst euer aktuelles Thema. Danach siehst du deinen Status."; return; }
    pill.className = "pill " + PILL[s.id];
    pill.textContent = s.name;
    const ids = cs => cs.map(c => `<strong>${anzeigeId(c.id)}</strong>`).join(", ");
    text.innerHTML = "Es zählen die Basis-Kompetenzen im aktuellen und im vorherigen Thema. " +
      (s.id === "on" ? "Du kannst alle mindestens «gut genug»." :
        [s.nochNicht.length ? `Das kannst du noch nicht: ${ids(s.nochNicht)}.` : "",
          s.offen.length ? `Noch nicht eingeschätzt: ${ids(s.offen)}.` : ""].filter(Boolean).join(" "));
  }

  function compHTML(c) {
    const v = state[c.id];
    return `<article class="comp"><div class="cid">${anzeigeId(c.id)}</div><div class="ctext"><p>Ich kann ${esc(c.t)}</p>
      <div class="tags"><span class="lvl">${STUFE[c.s]}</span>${c.ext ? `<span>Für Schnelle: ${esc(c.ext)}</span>` : ""}</div></div>
      <div class="actions"><div class="seg" role="group" aria-label="Einschätzung ${anzeigeId(c.id)}">${LBL.map((l, i) => `<button data-id="${c.id}" data-v="${i}" aria-pressed="${v === i}">${l}</button>`).join("")}</div></div></article>`;
  }
  function renderList() {
    const ar = $("f-area").value, sem = $("f-sem").value, lv = $("f-lvl").value, st = $("f-st").value,
      q = $("f-q").value.trim().toLowerCase();
    const ok = c => {
      const t = topicOf(c.topic);
      if (lv !== "all" && c.s !== lv) return false;
      if (st === "open" && state[c.id] >= 1) return false;
      if ((st === "1" || st === "2") && String(state[c.id]) !== st) return false;
      if (q && !(c.t + " " + anzeigeId(c.id) + " " + t.name).toLowerCase().includes(q)) return false;
      return true;
    };
    const L = $("list"); let html = "";
    AREAS.forEach(a => {
      if (ar !== "all" && ar !== a.id) return;
      let inner = "";
      topicsIn(a.id).forEach(t => {
        if (sem !== "all" && String(semOf(t)) !== sem) return;
        const cs = byTopic(t.id).filter(ok); if (!cs.length) return;
        const head = `<div class="topic-head"><h3>${esc(t.name)}</h3><span class="meta">${semLabel(t)} · ${byTopic(t.id).length} Kompetenzen</span></div>`;
        inner += `<div class="panel topic" id="t-${t.id}">${head}${cs.map(compHTML).join("")}</div>`;
      });
      if (inner) html += `<div class="area"><div class="area-head"><h2>${a.name}</h2><p class="help">${a.help}</p></div>${inner}</div>`;
    });
    L.innerHTML = html || `<p class="empty">Keine Kompetenz passt zu diesen Filtern.</p>`;
    L.querySelectorAll(".seg button").forEach(b => b.onclick = () => {
      const id = b.dataset.id, v = +b.dataset.v;
      speichere(id, state[id] === v ? undefined : v);
    });
  }
  function renderAll(keepScroll) { renderDemo(); renderOverview(); renderStatus(); const y = window.scrollY; renderList(); if (keepScroll) window.scrollTo(0, y); }
  ["f-area", "f-sem", "f-lvl", "f-st"].forEach(id => $(id).onchange = renderList);
  $("f-q").oninput = renderList;
  $("f-sem").innerHTML = `<option value="all">Alle Semester</option>` +
    [...new Set(TOPICS.map(semOf).filter(Boolean))].map(s => `<option value="${s}">${s}. Semester</option>`).join("");
  $("stufen").innerHTML = Object.keys(STUFE).map(s => `<div><dt>${STUFE[s]}</dt><dd>${STUFE_HILFE[s]}</dd></div>`).join("");
  renderAll();
})();
