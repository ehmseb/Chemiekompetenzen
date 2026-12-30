// Klassenüberblick für die Lehrperson.
// Die Namensliste (Code → Name) wird nur in diesem Browser gelesen und nie an den Server geschickt.
"use strict";
(async function () {
  const $ = s => document.querySelector(s);
  const NAMEN_KEY = "kr-namen";
  const KLASSE_KEY = "kr-klasse";
  const THEMA_KEY = "kr-lp-thema";
  const CODE_RE = /^[23456789abcdefghjkmnpqrstuvwxyz]{12}$/;

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };

  async function api(pfad, opt = {}) {
    const r = await fetch(pfad, {
      ...opt, headers: opt.body ? { "Content-Type": "application/json" } : undefined,
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && pfad !== "/api/lp/anmelden") { zeigeLogin(); throw new Error("abgemeldet"); }
    if (!r.ok) throw new Error(d.fehler || "Fehler " + r.status);
    return d;
  }

  /* ----------------------------- Bestätigung ----------------------------- */
  function bestaetige(titel, text, aktion) {
    const d = $("#confirm");
    $("#confirm-title").textContent = titel; $("#confirm-text").textContent = text; $("#confirm-yes").textContent = aktion;
    return new Promise(res => {
      const fertig = v => { d.close(); res(v); };
      $("#confirm-yes").onclick = () => fertig(true);
      $("#confirm-no").onclick = () => fertig(false);
      d.oncancel = e => { e.preventDefault(); fertig(false); };
      d.onclick = e => { if (e.target === d) fertig(false); };
      d.showModal();
    });
  }

  /* -------------------------------- Namen -------------------------------- */
  let namen = {}; // code -> name, nur im Browser
  let merken = false;
  try { const g = ls.get(NAMEN_KEY); if (g) { namen = JSON.parse(g) || {}; merken = true; } } catch (e) { }
  const nameVon = c => namen[c] || null;
  const label = c => namen[c] || c;

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const zeilen = text.split(/\r?\n/).filter(z => z.trim());
    if (!zeilen.length) return {};
    const trenn = [";", "\t", ","].find(t => zeilen[0].includes(t)) || ";";
    const split = z => z.split(trenn).map(x => x.trim().replace(/^"(.*)"$/, "$1").replace(/""/g, '"'));
    const kopf = split(zeilen[0]).map(x => x.toLowerCase());
    let ci = kopf.indexOf("code"), ni = kopf.indexOf("name"), start = 1;
    if (ci < 0) { start = 0; ci = -1; ni = -1; } // ohne Kopfzeile: Code-Spalte erkennen, Name = erste andere Textspalte
    const out = {};
    for (const z of zeilen.slice(start)) {
      const f = split(z);
      let code = ci >= 0 ? f[ci] : f.find(x => CODE_RE.test(x));
      if (!code && ci < 0) {
        const m = z.match(/\/k\/([23456789a-z]{12})/); code = m && m[1];
      }
      if (!code || !CODE_RE.test(code)) continue;
      const name = ni >= 0 ? f[ni] : f.find(x => x && x !== code && !/^https?:/.test(x) && !CODE_RE.test(x));
      if (name) out[code] = name.replace(/^'/, "");
    }
    return out;
  }

  function renderNamen() {
    const n = Object.keys(namen).length;
    const d = $("#names-notice");
    d.innerHTML = `<span>${n ? `<strong>Namensliste:</strong> ${n} Namen geladen${merken ? ", auf diesem Gerät gemerkt" : ", nur bis du die Seite schliesst"}.`
      : `<strong>Keine Namensliste geladen.</strong> Ohne sie siehst du nur die Codes.`} Die Liste bleibt in diesem Browser und geht nie an den Server.</span>
      <span class="acts">
        <button class="btn-ghost" id="names-load">Namensliste laden</button>
        ${n ? `<button class="btn-ghost" id="names-remember">${merken ? "Nicht mehr merken" : "Auf diesem Gerät merken"}</button>
               <button class="btn-ghost danger" id="names-forget">Namen entfernen</button>` : ""}
      </span>`;
    $("#names-load").onclick = () => $("#names-file").click();
    if (n) {
      $("#names-remember").onclick = () => { merken = !merken; speichereNamen(); renderNamen(); };
      $("#names-forget").onclick = () => { namen = {}; merken = false; ls.del(NAMEN_KEY); renderNamen(); renderAlles(); };
    }
  }
  function speichereNamen() { if (merken) ls.set(NAMEN_KEY, JSON.stringify(namen)); else ls.del(NAMEN_KEY); }

  $("#names-file").onchange = async e => {
    let neu = 0, alle = 0;
    for (const f of e.target.files) {
      const m = parseCSV(await f.text());
      alle += Object.keys(m).length;
      for (const [c, n] of Object.entries(m)) { if (namen[c] !== n) neu++; namen[c] = n; }
    }
    e.target.value = "";
    speichereNamen(); renderNamen(); renderAlles();
    toast(alle ? `${alle} Namen gelesen, ${neu} neu oder geändert` : "Keine Codes mit Namen gefunden. Spalten «code» und «name» nötig.");
  };

  /* --------------------------------- CSV --------------------------------- */
  const linkVon = c => `${location.origin}/k/${c}`;
  const csvFeld = s => {
    s = String(s ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // keine Formeln in Excel
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  function ladeHerunter(dateiname, zeilen) {
    const text = "﻿" + zeilen.map(z => z.map(csvFeld).join(";")).join("\r\n") + "\r\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = dateiname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function csvKlasse(klasse, codes) {
    ladeHerunter(`kompetenzraster-${klasse.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`,
      [["klasse", "code", "link", "name"], ...codes.map(c => [klasse, c, linkVon(c), nameVon(c) || ""])]);
  }

  /* ------------------------------ Anmeldung ------------------------------ */
  function zeigeLogin() { $("#login").hidden = false; $("#app").hidden = true; $("#pw").focus(); }
  $("#login-form").onsubmit = async e => {
    e.preventDefault(); $("#login-err").textContent = "";
    try { await api("/api/lp/anmelden", { method: "POST", body: { passwort: $("#pw").value } }); $("#pw").value = ""; await start(); }
    catch (err) { $("#login-err").textContent = err.message; }
  };
  $("#logout").onclick = async () => { await api("/api/lp/abmelden", { method: "POST" }).catch(() => { }); zeigeLogin(); };

  /* ------------------------------- Daten -------------------------------- */
  let liste = await ladeKompetenzen();
  let { TOPICS, COMPS } = formeListe(liste, "neu"); // wechselt mit der Stundentafel der Klasse
  const tafelName = t => liste.stundentafeln[t]?.name || t;
  const compsOf = id => COMPS.filter(c => c.topic === id);
  let klassen = [], daten = null, sel = null;
  const SUS = () => {
    const cs = daten ? [...daten.codes] : [];
    return Object.keys(namen).length ? cs.sort((a, b) => label(a).localeCompare(label(b), "de")) : cs;
  };
  const wert = (s, k) => { const v = daten.einschaetzungen[s]?.[k]; return v == null ? null : v; };

  const tp = $("#tp");
  const og = (lab, ts) => ts.length ? `<optgroup label="${lab}">` + ts.map(t => `<option value="${t.id}">${esc(t.name)} (${semLabel(t)})</option>`).join("") + "</optgroup>" : "";
  function zeigeThemen(tafel) {
    ({ TOPICS, COMPS } = formeListe(liste, tafel));
    const vorher = tp.value || ls.get(THEMA_KEY);
    tp.innerHTML = og("Grundkompetenzen", GRUND.map(id => TOPICS.find(t => t.id === id)).filter(Boolean)) +
      og("Themenspezifisch", TOPICS.filter(t => !GRUND.includes(t.id) && t.id !== "sol")) +
      og("Überfachlich", TOPICS.filter(t => t.id === "sol"));
    tp.value = TOPICS.some(t => t.id === vorher) ? vorher : TOPICS[0].id;
  }
  zeigeThemen("neu");
  tp.onchange = () => { ls.set(THEMA_KEY, tp.value); sel = null; render(); };

  async function ladeKlassen() {
    klassen = (await api("/api/lp/klassen")).klassen;
    const cls = $("#cls"); const vorher = cls.value || ls.get(KLASSE_KEY);
    cls.innerHTML = klassen.map(k => `<option value="${esc(k.klasse)}">${esc(k.klasse)} (${k.anzahl})</option>`).join("");
    if (klassen.some(k => k.klasse === vorher)) cls.value = vorher;
    $("#cls-options").innerHTML = klassen.map(k => `<option value="${esc(k.klasse)}">`).join("");
    $("#empty-hint").hidden = klassen.length > 0;
    $("#overview-area").hidden = !klassen.length;
    $("#cls").parentElement.hidden = !klassen.length;
    renderKlassenListe();
  }
  async function ladeDaten() {
    const k = $("#cls").value;
    daten = k ? await api("/api/lp/klassen/" + encodeURIComponent(k)) : null;
    if (daten) zeigeThemen(daten.stundentafel);
    if (k) ls.set(KLASSE_KEY, k);
    // Ohne gemerkte Wahl: das Thema mit den meisten Einschätzungen zeigen
    if (daten && !ls.get(THEMA_KEY)) {
      const n = id => compsOf(id).reduce((a, c) => a + daten.codes.filter(s => wert(s, c.id) != null).length, 0);
      const best = TOPICS.reduce((b, t) => n(t.id) > n(b.id) ? t : b, TOPICS[0]);
      tp.value = best.id;
    }
    sel = null; render();
  }
  $("#cls").onchange = () => ladeDaten().catch(e => toast(e.message));

  /* ------------------------------ Übersicht ------------------------------ */
  const statusVon = (s, id) => statusFuer({ TOPICS, COMPS }, id, k => wert(s, k));
  function dist(k) { const d = [0, 0, 0, 0]; SUS().forEach(s => { const v = wert(s, k); d[v == null ? 3 : v]++; }); return d; }
  function barHTML(d) {
    const N = SUS().length || 1, cls = ["l0", "l1", "l2", "ln"];
    return `<div class="bar" role="img" aria-label="${d[0]} kann ich noch nicht, ${d[1]} gut genug, ${d[2]} besonders gut, ${d[3]} noch nicht eingeschätzt">` +
      d.map((n, i) => n ? `<i class="${cls[i]}" style="width:${n / N * 100}%"></i>` : "").join("") + "</div>";
  }

  function render() {
    if (!daten) { $("#kpis").innerHTML = ""; $("#todo").innerHTML = ""; $("#hm").innerHTML = ""; $("#detail").innerHTML = ""; return; }
    const id = tp.value, cs = compsOf(id), S = SUS(), N = S.length;
    const answered = S.filter(s => cs.some(c => wert(s, c.id) != null)).length;
    let tot = 0, zero = 0; S.forEach(s => cs.forEach(c => { const v = wert(s, c.id); if (v != null) { tot++; if (v === 0) zero++; } }));
    const st = S.map(s => statusVon(s, id)), on = st.filter(x => x?.id === "on").length;
    $("#kpis").innerHTML = [
      [`${answered}/${N}`, "SchülerInnen mit Einschätzung"],
      [tot ? Math.round(zero / tot * 100) + "%" : "-", "Einschätzungen «kann ich noch nicht»"],
      [st.some(Boolean) ? `${on}/${N}` : "-", "on track"],
      [String(cs.length), "Kompetenzen im Thema"]].map(([b, t]) => `<div class="kpi"><b>${b}</b><span>${t}</span></div>`).join("");
    const rows = cs.map(c => ({ c, d: dist(c.id) })).sort((a, b) => (b.d[0] / (N - b.d[3] || 1)) - (a.d[0] / (N - a.d[3] || 1)));
    $("#todo").innerHTML = rows.map(({ c, d }) => `<li><span class="cid">${anzeigeId(c.id)}</span><span><span class="lvl">${STUFE[c.s]}</span> ${esc(c.t)}</span>${barHTML(d)}</li>`).join("");
    let h = '<thead><tr><th class="name">SchülerIn</th>' + cs.map(c => `<th scope="col" data-k="${c.id}" class="${sel && sel.k === c.id && !sel.s ? "colsel" : ""}" style="cursor:pointer">${anzeigeId(c.id)}</th>`).join("") + "<th>gut genug</th><th>Status</th></tr></thead><tbody>";
    S.forEach((s, i) => {
      const ok = cs.filter(c => wert(s, c.id) >= 1).length;
      h += `<tr class="${sel && sel.s === s && !sel.k ? "sel" : ""}"><th class="name${nameVon(s) ? "" : " mono"}" scope="row" data-s="${s}" style="cursor:pointer">${esc(label(s))}</th>` +
        cs.map(c => { const v = wert(s, c.id); return `<td class="c ${v == null ? "ln" : "l" + v}" data-s="${s}" data-k="${c.id}" title="${esc(label(s))} · ${anzeigeId(c.id)}: ${v == null ? "noch nicht eingeschätzt" : LBL[v]}"></td>`; }).join("") +
        `<td class="sum">${ok}/${cs.length}</td><td>${st[i] ? `<span class="pill ${PILL[st[i].id]}">${st[i].name}</span>` : ""}</td></tr>`;
    });
    $("#hm").innerHTML = h + "</tbody>";
    renderDetail(id);
  }

  function renderDetail(id) {
    const el = $("#detail"); if (!sel) { el.innerHTML = ""; return; }
    const S = SUS(), names = arr => arr.map(s => esc(label(s))).join(", ");
    if (sel.k && sel.s) {
      const c = COMPS.find(x => x.id === sel.k), v = wert(sel.s, sel.k);
      el.innerHTML = `<div><strong>${esc(label(sel.s))} · ${anzeigeId(c.id)}</strong>: ${v == null ? "noch nicht eingeschätzt" : LBL[v]}</div><div class="names">${esc(c.t)}</div>`; return;
    }
    if (sel.k) {
      const c = COMPS.find(x => x.id === sel.k);
      el.innerHTML = `<div><strong>${anzeigeId(c.id)}</strong> <span class="lvl">${STUFE[c.s]}</span> ${esc(c.t)}</div>` +
        [0, 1, 2].map(l => `<div><strong>${LBL[l]}:</strong> <span class="names">${names(S.filter(s => wert(s, c.id) === l)) || "niemand"}</span></div>`).join("") +
        `<div><strong>noch nicht eingeschätzt:</strong> <span class="names">${names(S.filter(s => wert(s, c.id) == null)) || "niemand"}</span></div>`;
      return;
    }
    const s = sel.s, cs = compsOf(id);
    const miss = cs.filter(c => wert(s, c.id) === 0), na = cs.filter(c => wert(s, c.id) == null);
    const st = statusVon(s, id);
    el.innerHTML = `<div><strong>${esc(label(s))}</strong>${st ? ` · ${st.name}` : ""}</div>` +
      `<div><strong>Kann ich noch nicht:</strong> <span class="names">${miss.map(c => anzeigeId(c.id)).join(", ") || "keine"}</span></div>` +
      `<div><strong>Keine Angabe:</strong> <span class="names">${na.map(c => anzeigeId(c.id)).join(", ") || "keine"}</span></div>` +
      (st?.fehlt.length ? `<div><strong>Fehlt für «on track»:</strong> <span class="names">${st.fehlt.map(c => anzeigeId(c.id)).join(", ")}</span></div>` : "") +
      `<div class="st-row"><span class="names">Code <span class="mono">${s}</span></span>
        <button class="btn-ghost" id="d-copy">Link kopieren</button>
        <button class="btn-ghost danger" id="d-del">Link löschen</button></div>`;
    $("#d-copy").onclick = () => copy(linkVon(s), "Link kopiert");
    $("#d-del").onclick = async () => {
      if (!await bestaetige(`Link von ${label(s)} löschen?`, "Der Link funktioniert danach nicht mehr, und alle Einschätzungen dazu werden gelöscht. Das lässt sich nicht rückgängig machen.", "Link löschen")) return;
      try { await api("/api/lp/codes/" + s, { method: "DELETE" }); toast("Link gelöscht"); await ladeKlassen(); await ladeDaten(); }
      catch (e) { toast(e.message); }
    };
  }
  $("#hm").addEventListener("click", e => {
    const t = e.target.closest("[data-s],[data-k]"); if (!t) return;
    sel = { s: t.dataset.s || null, k: t.dataset.k || null }; render();
  });

  /* ---------------------------- Links verwalten ---------------------------- */
  function renderKlassenListe() {
    const ul = $("#class-list");
    ul.hidden = !klassen.length;
    ul.innerHTML = klassen.map((k, i) => `<li><span><strong>${esc(k.klasse)}</strong> <span class="meta">· ${k.anzahl} Links · ${esc(tafelName(k.stundentafel))}</span></span>
      <span class="acts">
        <button class="btn-ghost" data-csv="${i}">Liste herunterladen</button>
        <button class="btn-ghost" data-slips="${i}">Linkzettel</button>
        <button class="btn-ghost danger" data-del="${i}">Klasse löschen</button>
      </span></li>`).join("");
    const codesVon = async i => (await api("/api/lp/klassen/" + encodeURIComponent(klassen[i].klasse))).codes;
    ul.querySelectorAll("[data-csv]").forEach(b => b.onclick = async () => { const k = klassen[b.dataset.csv]; csvKlasse(k.klasse, await codesVon(b.dataset.csv)); });
    ul.querySelectorAll("[data-slips]").forEach(b => b.onclick = async () => zeigeZettel(await codesVon(b.dataset.slips)));
    ul.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
      const k = klassen[b.dataset.del];
      if (!await bestaetige(`Klasse ${k.klasse} löschen?`, `Alle ${k.anzahl} Links dieser Klasse funktionieren danach nicht mehr, und alle Einschätzungen werden gelöscht. Das lässt sich nicht rückgängig machen.`, "Klasse löschen")) return;
      try { await api("/api/lp/klassen/" + encodeURIComponent(k.klasse), { method: "DELETE" }); toast("Klasse gelöscht"); await ladeKlassen(); await ladeDaten(); }
      catch (e) { toast(e.message); }
    });
  }

  // Gibt es die Klasse schon, steht ihre Stundentafel fest.
  const tafelWahl = $("#new-tafel");
  tafelWahl.innerHTML = `<option value="">Bitte wählen …</option>` +
    Object.keys(liste.stundentafeln).map(t => `<option value="${t}">${esc(tafelName(t))}</option>`).join("");
  function gleicheTafelAb() {
    const name = $("#new-cls").value.trim().replace(/\s+/g, " ");
    const k = klassen.find(x => x.klasse === name);
    if (k) tafelWahl.value = k.stundentafel; else if (tafelWahl.disabled) tafelWahl.value = "";
    tafelWahl.disabled = !!k;
  }
  $("#new-cls").oninput = gleicheTafelAb;
  $("#new-form").onsubmit = async e => {
    e.preventDefault(); $("#new-err").textContent = "";
    try {
      const r = await api("/api/lp/klassen", { method: "POST", body: { klasse: $("#new-cls").value, anzahl: Number($("#new-n").value), stundentafel: tafelWahl.value } });
      csvKlasse(r.klasse, r.codes);
      toast(`${r.codes.length} Links erzeugt. Liste wurde heruntergeladen.`);
      $("#new-cls").value = ""; tafelWahl.value = ""; tafelWahl.disabled = false;
      await ladeKlassen(); $("#cls").value = r.klasse; await ladeDaten();
    } catch (err) { $("#new-err").textContent = err.message; }
  };

  /* ------------------------ Kompetenzen bearbeiten ------------------------ */
  let bearbeiten = [];
  const bt = $("#ed-topic");
  bt.innerHTML = liste.themen.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
  const stufenFuer = thema => thema === "sol" ? ["Ü"] : ["B", "S", "E"];
  const stufenOptionen = (thema, s) => stufenFuer(thema).map(x => `<option value="${x}"${x === s ? " selected" : ""}>${STUFE[x]}</option>`).join("");

  async function ladeBearbeiten() {
    bearbeiten = (await api("/api/lp/kompetenzen")).kompetenzen;
    renderBearbeiten();
  }
  /** Nach einer Änderung: geltende Liste neu laden, damit Überblick und Status stimmen. */
  async function nachAenderung(text, id) {
    // Ungespeicherte Eingaben in den anderen Zeilen überstehen das Neuzeichnen.
    const entwuerfe = [...document.querySelectorAll("#ed-list li[data-id]")].filter(li => li.dataset.id !== id && li.querySelector("textarea"))
      .map(li => ({ id: li.dataset.id, text: li.querySelector("textarea").value, stufe: li.querySelector("select").value }))
      .filter(x => { const k = bearbeiten.find(y => y.id === x.id); return k.formulierung !== x.text || k.stufe !== x.stufe; });
    liste = await ladeKompetenzen();
    zeigeThemen(daten ? daten.stundentafel : "neu"); sel = null; render();
    await ladeBearbeiten();
    entwuerfe.forEach(x => {
      const li = document.querySelector(`#ed-list li[data-id="${x.id}"]`);
      if (li?.querySelector("textarea")) { li.querySelector("textarea").value = x.text; li.querySelector("select").value = x.stufe; }
    });
    toast(text);
  }
  function renderBearbeiten() {
    const ks = bearbeiten.filter(k => k.thema_id === bt.value);
    $("#ed-list").innerHTML = ks.map(k => {
      const geaendert = k.original && (k.original.formulierung !== k.formulierung || k.original.stufe !== k.stufe);
      const id = anzeigeId(k.id);
      return k.entfernt
        ? `<li data-id="${k.id}" class="ed-weg"><span class="cid">${id}</span><span>${esc(k.formulierung)} <span class="meta">(entfernt)</span></span>
            <span class="acts"><button class="btn-ghost" data-tun="auf">Wieder aufnehmen</button></span></li>`
        : `<li data-id="${k.id}"><span class="cid">${id}</span>
            <textarea rows="2" maxlength="620" aria-label="Text ${id}">${esc(k.formulierung)}</textarea>
            <span class="acts"><select aria-label="Stufe ${id}">${stufenOptionen(k.thema_id, k.stufe)}</select>
              <button class="btn-primary" data-tun="sichern">Speichern</button>
              ${geaendert ? `<button class="btn-ghost" data-tun="original">Zurücksetzen</button>` : ""}
              <button class="btn-ghost danger" data-tun="weg">Entfernen</button></span></li>`;
    }).join("") || `<li class="empty">Dieses Thema hat noch keine Kompetenzen.</li>`;
    $("#ed-new-lvl").innerHTML = stufenOptionen(bt.value, "S");
  }
  bt.onchange = renderBearbeiten;
  $("#ed-list").addEventListener("click", async e => {
    const b = e.target.closest("[data-tun]"); if (!b) return;
    const li = b.closest("li"), k = bearbeiten.find(x => x.id === li.dataset.id), tun = b.dataset.tun;
    const wie = { formulierung: k.formulierung, stufe: k.stufe, entfernt: false };
    let text = "Gespeichert";
    if (tun === "sichern") { wie.formulierung = li.querySelector("textarea").value; wie.stufe = li.querySelector("select").value; }
    if (tun === "original") { Object.assign(wie, k.original); text = "Zurückgesetzt"; }
    if (tun === "auf") text = "Wieder aufgenommen";
    if (tun === "weg") {
      if (!await bestaetige(`${anzeigeId(k.id)} entfernen?`, "Die Kompetenz verschwindet für alle Klassen und zählt nicht mehr für den Status. Gespeicherte Einschätzungen bleiben erhalten, falls du sie wieder aufnimmst.", "Entfernen")) return;
      wie.entfernt = true; text = "Entfernt";
    }
    $("#ed-err").textContent = "";
    try { await api("/api/lp/kompetenzen/" + k.id, { method: "PUT", body: wie }); await nachAenderung(text, k.id); }
    catch (err) { $("#ed-err").textContent = err.message; toast(err.message); }
  });
  $("#ed-new").onsubmit = async e => {
    e.preventDefault(); $("#ed-err").textContent = "";
    try {
      await api("/api/lp/kompetenzen", { method: "POST", body: { thema_id: bt.value, formulierung: $("#ed-new-text").value, stufe: $("#ed-new-lvl").value } });
      $("#ed-new-text").value = "";
      await nachAenderung("Kompetenz hinzugefügt");
    } catch (err) { $("#ed-err").textContent = err.message; }
  };

  function zeigeZettel(codes) {
    const sortiert = Object.keys(namen).length ? [...codes].sort((a, b) => label(a).localeCompare(label(b), "de")) : codes;
    $("#slips").innerHTML = sortiert.map(c => `<div class="slip">
      <div class="who">${nameVon(c) ? esc(nameVon(c)) : "&nbsp;"}</div>
      <img src="/api/lp/qr/${c}" alt="QR-Code zum Link">
      <div class="mono">${esc(linkVon(c))}</div>
      <div class="meta">Mein Kompetenzraster Chemie. Link nicht weitergeben.</div></div>`).join("");
    $("#slips-area").hidden = false;
    $("#slips-area").scrollIntoView({ behavior: "smooth" });
  }
  $("#slips-print").onclick = () => window.print();
  $("#slips-close").onclick = () => { $("#slips-area").hidden = true; };

  function renderAlles() { render(); }

  async function start() {
    $("#login").hidden = true; $("#app").hidden = false;
    renderNamen();
    await ladeKlassen(); await ladeDaten(); await ladeBearbeiten();
  }

  try { await api("/api/lp/sitzung"); await start(); } catch (e) { if (e.message !== "abgemeldet") zeigeLogin(); }
})();
