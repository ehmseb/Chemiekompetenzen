import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import { erstelleApp } from "../src/app.js";
import { Anmeldung } from "../src/auth.js";
import { DateiStore, PgStore, type Store } from "../src/store.js";

const PASSWORT = "testpasswort-123";

function suite(name: string, macheStore: () => Promise<{ store: Store; aufraeumen: () => Promise<void> }>) {
  describe(name, () => {
    let server: Server, base: string, store: Store, aufraeumen: () => Promise<void>, cookie = "";

    before(async () => {
      ({ store, aufraeumen } = await macheStore());
      await store.init();
      const app = erstelleApp({ store, anmeldung: new Anmeldung(PASSWORT, "geheim"), sicher: false });
      await new Promise<void>((r) => { server = app.listen(0, () => r()); });
      const addr = server.address();
      base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    });
    after(async () => {
      await new Promise((r) => server.close(r));
      await store.close();
      await aufraeumen();
    });

    const lp = (pfad: string, opt: RequestInit = {}) =>
      fetch(base + pfad, { ...opt, headers: { "Content-Type": "application/json", cookie, ...(opt.headers ?? {}) } });

    test("Lehrpersonen-API ohne Anmeldung gesperrt", async () => {
      assert.equal((await fetch(base + "/api/lp/klassen")).status, 401);
    });

    test("falsches Passwort abgelehnt, richtiges setzt Cookie", async () => {
      assert.equal((await lp("/api/lp/anmelden", { method: "POST", body: JSON.stringify({ passwort: "falsch" }) })).status, 401);
      const r = await lp("/api/lp/anmelden", { method: "POST", body: JSON.stringify({ passwort: PASSWORT }) });
      assert.equal(r.status, 200);
      const sc = r.headers.get("set-cookie") ?? "";
      assert.match(sc, /HttpOnly/i);
      assert.match(sc, /SameSite=Strict/i);
      cookie = sc.split(";")[0];
      assert.equal((await lp("/api/lp/sitzung")).status, 200);
    });

    let codes: string[] = [];
    test("Links erzeugen, ungültige Eingaben abgelehnt", async () => {
      assert.equal((await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "<b>", anzahl: 3 }) })).status, 400);
      assert.equal((await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "2a", anzahl: 99 }) })).status, 400);
      const r = await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "2a", anzahl: 3 }) });
      assert.equal(r.status, 201);
      codes = (await r.json()).codes;
      assert.equal(codes.length, 3);
      assert.equal(new Set(codes).size, 3);
      codes.forEach((c) => assert.match(c, /^[23456789a-z]{12}$/));
      const k = await (await lp("/api/lp/klassen")).json();
      assert.deepEqual(k.klassen, [{ klasse: "2a", anzahl: 3 }]);
    });

    test("SchülerIn speichert und ändert Einschätzung", async () => {
      const url = `${base}/api/sus/${codes[0]}`;
      assert.deepEqual(await (await fetch(url)).json(), { einschaetzungen: {} });
      const put = (k: string, stufe: unknown) =>
        fetch(`${url}/${k}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stufe }) });
      assert.equal((await put("K1", 2)).status, 200);
      assert.equal((await put("K2", 0)).status, 200);
      assert.equal((await put("K2", 1)).status, 200);
      assert.equal((await put("K3", 1)).status, 200);
      assert.equal((await put("K3", null)).status, 200);
      assert.equal((await put("K999", 1)).status, 400);
      assert.equal((await put("K1", 3)).status, 400);
      assert.equal((await put("K1", "1")).status, 400);
      assert.deepEqual((await (await fetch(url)).json()).einschaetzungen, { K1: 2, K2: 1 });
    });

    test("Klassenüberblick enthält Codes und Einschätzungen, keine Namen", async () => {
      const d = await (await lp("/api/lp/klassen/2a")).json();
      assert.deepEqual(d.codes, codes);
      assert.deepEqual(d.einschaetzungen[codes[0]], { K1: 2, K2: 1 });
      assert.deepEqual(d.einschaetzungen[codes[1]], {});
    });

    test("unbekannter Code: 404, Schreiben ohne Wirkung", async () => {
      assert.equal((await fetch(`${base}/api/sus/zzzzzzzzzzzz`)).status, 404);
      const r = await fetch(`${base}/api/sus/zzzzzzzzzzzz/K1`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stufe: 1 }) });
      assert.equal(r.status, 404);
      assert.equal((await fetch(`${base}/api/sus/kurz`)).status, 404);
    });

    test("Seiten und Kopfzeilen", async () => {
      const r = await fetch(`${base}/k/${codes[0]}`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get("referrer-policy"), "no-referrer");
      assert.match(r.headers.get("content-security-policy") ?? "", /script-src 'self'/);
      assert.equal((await fetch(`${base}/lehrperson`)).status, 200);
      assert.equal((await (await fetch(`${base}/kompetenzen.json`)).json()).kompetenzen.length > 80, true);
    });

    test("QR-Code nur für Lehrperson", async () => {
      assert.equal((await fetch(`${base}/api/lp/qr/${codes[0]}`)).status, 401);
      const r = await lp(`/api/lp/qr/${codes[0]}`);
      assert.equal(r.status, 200);
      assert.match(await r.text(), /<svg/);
    });

    test("Link und Klasse löschen", async () => {
      assert.equal((await lp(`/api/lp/codes/${codes[0]}`, { method: "DELETE" })).status, 200);
      assert.equal((await fetch(`${base}/api/sus/${codes[0]}`)).status, 404);
      const r = await (await lp("/api/lp/klassen/2a", { method: "DELETE" })).json();
      assert.equal(r.geloescht, 2);
      assert.equal((await lp("/api/lp/klassen/2a")).status, 404);
    });

    test("Abmelden", async () => {
      await lp("/api/lp/abmelden", { method: "POST" });
      assert.equal((await fetch(base + "/api/lp/klassen")).status, 401);
    });
  });
}

suite("Datei-Speicher", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "kr-"));
  return { store: new DateiStore(path.join(dir, "daten.json")), aufraeumen: () => rm(dir, { recursive: true }) };
});

// Regel: In der CI laufen die Tests immer auch gegen Postgres (dieselbe Datenbankart wie
// Production). Lokal nur mit TEST_DATABASE_URL, z. B. nach make db-up.
if (process.env.CI && !process.env.TEST_DATABASE_URL) {
  test("Postgres-Tests in der CI", () => {
    assert.fail("TEST_DATABASE_URL fehlt in der CI; die Postgres-Tests dürfen dort nie ausfallen.");
  });
}

if (process.env.TEST_DATABASE_URL) {
  suite("Postgres", async () => {
    const store = new PgStore(process.env.TEST_DATABASE_URL!);
    return {
      store,
      aufraeumen: async () => {},
    };
  });
}

describe("Anmeldung", () => {
  test("abgelaufene oder manipulierte Sitzung ungültig", () => {
    const a = new Anmeldung(PASSWORT, "x");
    const { token } = a.neueSitzung(0);
    assert.equal(a.pruefeSitzung(token, 1000), true);
    assert.equal(a.pruefeSitzung(token, 13 * 3600 * 1000), false);
    assert.equal(a.pruefeSitzung(token.replace(/^\d/, "9"), 1000), false);
    assert.equal(new Anmeldung(PASSWORT, "y").pruefeSitzung(token, 1000), false);
  });
});
