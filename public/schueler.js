// Seite der SchülerInnen: /k/<code>. Der Code ist das einzige Merkmal, kein Name.
"use strict";
(async function () {
  const CODE = decodeURIComponent(location.pathname.split("/").filter(Boolean)[1] || "");
  const API = "/api/sus/" + encodeURIComponent(CODE);
  const THEMA_KEY = "kr-pionier-thema";
  const $ = id => document.getElementById(id);

  function fehlerSeite(text) {
    document.querySelectorAll(".section").forEach(s => s.hidden = true);
    const d = $("demo"); d.className = "notice warn"; d.textContent = text;
  }

  let TOPICS, COMPS, state = {};
  try {
    ({ TOPICS, COMPS } = await ladeKompetenzen());
    const r = await fetch(API);
    if (r.status === 404) return fehlerSeite("Diesen Link gibt es nicht. Prüfe, ob du ihn vollständig kopiert hast, oder frag deine Lehrperson.");
    if (r.status === 429) return fehlerSeite("Zu viele Versuche. Bitte warte ein paar Minuten.");
    if (!r.ok) throw new Error(String(r.status));
    state = (await r.json()).einschaetzungen || {};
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
        byTopic(t.id).map(c => `  ${c.id} [${state[c.id] == null ? "-" : LBL[state[c.id]]}] ${c.t}`).join("\n"));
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

  function renderPioneer() {
    const sel = $("pi-topic");
    const opts = TOPICS.filter(t => t.id !== "sol");
    if (!sel.options.length) {
      sel.innerHTML = opts.map(t => `<option value="${t.id}">${esc(t.name)} (${semLabel(t)})</option>`).join("");
      let gemerkt = null; try { gemerkt = localStorage.getItem(THEMA_KEY); } catch (e) { }
      sel.value = opts.some(t => t.id === gemerkt) ? gemerkt : opts[0].id;
      sel.onchange = () => { try { localStorage.setItem(THEMA_KEY, sel.value); } catch (e) { } renderPioneer(); };
    }
    const i = opts.findIndex(t => t.id === sel.value);
    const scope = [opts[i - 1], opts[i]].filter(Boolean);
    const need = scope.flatMap(t => byTopic(t.id)).filter(c => c.s === "B");
    const miss = need.filter(c => !(state[c.id] >= 1));
    const pill = $("pi-pill");
    pill.className = "pill " + (miss.length ? "no" : "yes");
    pill.textContent = miss.length ? `noch nicht erreicht · ${need.length - miss.length}/${need.length} Basis` : "erreicht";
    $("pi-missing").innerHTML = miss.length
      ? `Pionierstatus heisst: alle Basis-Kompetenzen (B) im aktuellen und im vorherigen Thema mindestens «gut genug». Es fehlen noch ${miss.map(c => `<strong>${c.id}</strong>`).join(", ")}.`
      : `Alle Basis-Kompetenzen im aktuellen und im vorherigen Thema sitzen. Du darfst in SOL-Phasen ausserhalb des Zimmers arbeiten.`;
  }

  function practiceText(c) {
    const t = topicOf(c.topic);
    return `Modus: Lücke schliessen\nThema: ${t.name}\nKompetenz ${c.id}: Ich kann ${c.t}\nMein Stand: ${state[c.id] == null ? "noch nicht eingeschätzt" : LBL[state[c.id]]}`;
  }
  function compHTML(c) {
    const v = state[c.id];
    return `<article class="comp"><div class="cid">${c.id}</div><div class="ctext"><p>Ich kann ${esc(c.t)}</p>
      <div class="tags"><span class="lvl" title="${STUFE[c.s]}">${c.s}</span>${c.proof ? `<span>${c.s === "S" ? "Üben" : "Nachweis"}: ${esc(c.proof)}</span>` : ""}${c.ext ? `<span>Für Schnelle: ${esc(c.ext)}</span>` : ""}</div></div>
      <div class="actions"><div class="seg" role="group" aria-label="Einschätzung ${c.id}">${LBL.map((l, i) => `<button data-id="${c.id}" data-v="${i}" aria-pressed="${v === i}">${l}</button>`).join("")}</div>
      ${c.s !== "S" ? `<button class="btn-ghost" data-p="${c.id}">Mit GymiMate üben</button>` : ""}</div></article>`;
  }
  function renderList() {
    const ar = $("f-area").value, sem = $("f-sem").value, lv = $("f-lvl").value, st = $("f-st").value,
      q = $("f-q").value.trim().toLowerCase();
    const ok = c => {
      const t = topicOf(c.topic);
      if (lv !== "all" && c.s !== lv) return false;
      if (st === "open" && state[c.id] >= 1) return false;
      if ((st === "1" || st === "2") && String(state[c.id]) !== st) return false;
      if (q && !(c.t + " " + c.id + " " + t.name).toLowerCase().includes(q)) return false;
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
    L.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
      const c = COMPS.find(x => x.id === b.dataset.p);
      copy(practiceText(c), "Kopiert. In GymiMate einfügen, um zu üben.");
    });
  }
  function renderAll(keepScroll) { renderDemo(); renderOverview(); renderPioneer(); const y = window.scrollY; renderList(); if (keepScroll) window.scrollTo(0, y); }
  ["f-area", "f-sem", "f-lvl", "f-st"].forEach(id => $(id).onchange = renderList);
  $("f-q").oninput = renderList;
  renderAll();
})();
