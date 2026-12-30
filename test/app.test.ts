import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import pg from "pg";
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
      assert.equal((await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "<b>", anzahl: 3, stundentafel: "neu" }) })).status, 400);
      assert.equal((await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "2a", anzahl: 99, stundentafel: "neu" }) })).status, 400);
      const r = await lp("/api/lp/klassen", { method: "POST", body: JSON.stringify({ klasse: "2a", anzahl: 3, stundentafel: "neu" }) });
      assert.equal(r.status, 201);
      codes = (await r.json()).codes;
      assert.equal(codes.length, 3);
      assert.equal(new Set(codes).size, 3);
      codes.forEach((c) => assert.match(c, /^[23456789a-z]{12}$/));
      const k = await (await lp("/api/lp/klassen")).json();
      assert.deepEqual(k.klassen, [{ klasse: "2a", anzahl: 3, stundentafel: "neu" }]);
    });

    test("SchülerIn speichert und ändert Einschätzung", async () => {
      const url = `${base}/api/sus/${codes[0]}`;
      assert.deepEqual(await (await fetch(url)).json(), { stundentafel: "neu", einschaetzungen: {} });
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

    // Regel: docs/konzepte/stundentafeln.md
    test("Stundentafel pro Klasse: Pflicht bei neuen, bleibt gespeichert, nie zwei", async () => {
      const post = (body: object) => lp("/api/lp/klassen", { method: "POST", body: JSON.stringify(body) });
      assert.equal((await post({ klasse: "3b", anzahl: 1 })).status, 400);
      assert.equal((await post({ klasse: "3b", anzahl: 1, stundentafel: "uralt" })).status, 400);
      const erste = await post({ klasse: "3b", anzahl: 1, stundentafel: "alt" });
      assert.equal(erste.status, 201);
      const code = (await erste.json()).codes[0];
      assert.equal((await (await fetch(`${base}/api/sus/${code}`)).json()).stundentafel, "alt");
      assert.equal((await post({ klasse: "3b", anzahl: 1, stundentafel: "neu" })).status, 409);
      const weitere = await (await post({ klasse: "3b", anzahl: 1 })).json();
      assert.equal(weitere.stundentafel, "alt");
      assert.equal((await (await fetch(`${base}/api/sus/${weitere.codes[0]}`)).json()).stundentafel, "alt");
      const d = await (await lp("/api/lp/klassen/3b")).json();
      assert.equal(d.stundentafel, "alt");
      assert.equal(d.codes.length, 2);
      const k = await (await lp("/api/lp/klassen")).json();
      assert.deepEqual(k.klassen.find((x: { klasse: string }) => x.klasse === "3b"), { klasse: "3b", anzahl: 2, stundentafel: "alt" });
      await lp("/api/lp/klassen/3b", { method: "DELETE" });
    });

    test("Klassenüberblick enthält Codes und Einschätzungen, keine Namen", async () => {
      const d = await (await lp("/api/lp/klassen/2a")).json();
      assert.deepEqual(d.codes, codes);
      assert.deepEqual(d.einschaetzungen[codes[0]], { K1: 2, K2: 1 });
      assert.deepEqual(d.einschaetzungen[codes[1]], {});
    });

    // Regeln: docs/konzepte/kompetenzen-bearbeiten.md
    type K = { id: string; formulierung: string; stufe: string; stufe_name: string; thema_id: string; entfernt?: boolean; eigen?: boolean };
    const oeffentlich = async () => (await (await fetch(`${base}/kompetenzen.json`)).json()).kompetenzen as K[];
    const finde = async (id: string) => (await oeffentlich()).find((k) => k.id === id);
    const alle = async () => (await (await lp("/api/lp/kompetenzen")).json()).kompetenzen as K[];
    const aendere = (id: string, body: object) => lp(`/api/lp/kompetenzen/${id}`, { method: "PUT", body: JSON.stringify(body) });
    const neueK = (body: object) => lp("/api/lp/kompetenzen", { method: "POST", body: JSON.stringify(body) });
    const schaetze = (k: string, stufe: number) =>
      fetch(`${base}/api/sus/${codes[0]}/${k}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stufe }) });
    const text = "Ich kann etwas Neues erklären.";

    test("Kompetenzen bearbeiten: nur angemeldet", async () => {
      assert.equal((await fetch(`${base}/api/lp/kompetenzen`)).status, 401);
      const json = { "Content-Type": "application/json" };
      assert.equal((await fetch(`${base}/api/lp/kompetenzen`, { method: "POST", headers: json, body: "{}" })).status, 401);
      assert.equal((await fetch(`${base}/api/lp/kompetenzen/K30`, { method: "PUT", headers: json, body: "{}" })).status, 401);
    });

    test("Kompetenzen bearbeiten: ungültige Angaben abgelehnt", async () => {
      const gut = { formulierung: text, stufe: "B", entfernt: false };
      assert.equal((await aendere("K999", gut)).status, 404);
      assert.equal((await aendere("K30", { ...gut, stufe: "G" })).status, 400);
      assert.equal((await aendere("K30", { ...gut, stufe: "Ü" })).status, 400);
      assert.equal((await aendere("S1", { ...gut, stufe: "B" })).status, 400);
      assert.equal((await aendere("K30", { ...gut, formulierung: "Ich kann" })).status, 400);
      assert.equal((await aendere("K30", { ...gut, formulierung: "x".repeat(601) })).status, 400);
      assert.equal((await aendere("K30", { ...gut, entfernt: "ja" })).status, 400);
      assert.equal((await neueK({ thema_id: "gibtsnicht", formulierung: text, stufe: "B" })).status, 400);
      assert.equal((await oeffentlich()).length, 88);
    });

    test("Kompetenzen bearbeiten: ändern und zurücksetzen", async () => {
      const original = (await finde("K30"))!;
      assert.equal((await aendere("K30", { formulierung: "Metalle  beschreiben.", stufe: "B", entfernt: false })).status, 200);
      const k = (await finde("K30"))!;
      assert.deepEqual([k.formulierung, k.stufe, k.stufe_name, k.thema_id], ["Ich kann Metalle beschreiben.", "B", "Basis", "metalle"]);
      assert.equal((await store.anpassungen()).length, 1);
      assert.equal((await aendere("K30", { formulierung: original.formulierung, stufe: original.stufe, entfernt: false })).status, 200);
      assert.deepEqual(await finde("K30"), original);
      assert.equal((await store.anpassungen()).length, 0);
    });

    test("Kompetenzen bearbeiten: entfernen und wieder aufnehmen, Einschätzungen bleiben", async () => {
      const k1 = (await finde("K1"))!;
      const daten = { formulierung: k1.formulierung, stufe: k1.stufe };
      assert.equal((await aendere("K1", { ...daten, entfernt: true })).status, 200);
      assert.equal(await finde("K1"), undefined);
      assert.equal((await alle()).find((k) => k.id === "K1")!.entfernt, true);
      assert.equal((await schaetze("K1", 0)).status, 400);
      assert.equal((await aendere("K1", { ...daten, entfernt: false })).status, 200);
      assert.deepEqual((await store.person(codes[0]))!.einschaetzungen, { K1: 2, K2: 1 });
    });

    test("Kompetenzen bearbeiten: hinzufügen, Nummern nie doppelt", async () => {
      const r = await neueK({ thema_id: "metalle", formulierung: text, stufe: "B" });
      assert.equal(r.status, 201);
      assert.equal((await r.json()).id, "N1");
      const k = (await finde("N1"))!;
      assert.deepEqual([k.formulierung, k.stufe, k.thema_id], [text, "B", "metalle"]);
      assert.equal((await schaetze("N1", 2)).status, 200);
      assert.equal((await aendere("N1", { formulierung: text, stufe: "E", entfernt: true })).status, 200);
      assert.equal(await finde("N1"), undefined);
      assert.equal((await (await neueK({ thema_id: "sol", formulierung: text, stufe: "Ü" })).json()).id, "N2");
      assert.equal((await schaetze("N1", 1)).status, 400);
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
      aufraeumen: async () => {
        // Eigene Kompetenzen bleiben sonst für den nächsten Lauf stehen.
        const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
        await db.connect();
        await db.query("DELETE FROM kompetenz_anpassungen");
        await db.end();
      },
    };
  });
}

// Regel: Daten aus der Zeit vor den Stundentafeln gelten als «neu», Einschätzungen bleiben.
describe("Migration: Bestehende Daten bekommen die neue Stundentafel", () => {
  const code = "aaaaaaaaaaaa";
  async function pruefe(store: Store) {
    await store.init();
    await store.init(); // die App führt init bei jedem Start aus
    assert.deepEqual(await store.person(code), { stundentafel: "neu", einschaetzungen: { K1: 2 } });
    assert.deepEqual(await store.klassen(), [{ klasse: "alt1", anzahl: 1, stundentafel: "neu" }]);
    await store.close();
  }

  test("Datei-Speicher", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "kr-"));
    const datei = path.join(dir, "daten.json");
    await writeFile(datei, JSON.stringify({
      version: 1, personen: { [code]: { klasse: "alt1", erstellt: "2026-12-18T00:00:00Z", einschaetzungen: { K1: 2 } } },
    }));
    await pruefe(new DateiStore(datei));
    await rm(dir, { recursive: true });
  });

  if (process.env.TEST_DATABASE_URL) {
    test("Postgres", async () => {
      const url = process.env.TEST_DATABASE_URL!;
      const db = new pg.Client({ connectionString: url });
      await db.connect();
      try {
        // Tabellen wie im Release vom 18.12.2026, in einem eigenen Schema
        await db.query(`
          DROP SCHEMA IF EXISTS migrationstest CASCADE;
          CREATE SCHEMA migrationstest;
          CREATE TABLE migrationstest.personen (
            code TEXT PRIMARY KEY, klasse TEXT NOT NULL, erstellt TIMESTAMPTZ NOT NULL DEFAULT now());
          CREATE TABLE migrationstest.einschaetzungen (
            code TEXT NOT NULL REFERENCES migrationstest.personen(code) ON DELETE CASCADE,
            kompetenz TEXT NOT NULL, stufe SMALLINT NOT NULL CHECK (stufe BETWEEN 0 AND 2),
            geaendert TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (code, kompetenz));
          INSERT INTO migrationstest.personen (code, klasse) VALUES ('${code}', 'alt1');
          INSERT INTO migrationstest.einschaetzungen (code, kompetenz, stufe) VALUES ('${code}', 'K1', 2);`);
        const mitSchema = new URL(url);
        mitSchema.searchParams.set("options", "-c search_path=migrationstest");
        await pruefe(new PgStore(mitSchema.toString()));
      } finally {
        await db.query("DROP SCHEMA IF EXISTS migrationstest CASCADE");
        await db.end();
      }
    });
  }
});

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
