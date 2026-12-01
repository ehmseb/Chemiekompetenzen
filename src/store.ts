import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { neuerCode } from "./codes.js";

/** 0 = kann ich noch nicht, 1 = gut genug, 2 = besonders gut */
export type Stufe = 0 | 1 | 2;
export type Einschaetzungen = Record<string, Stufe>;

export interface KlassenInfo {
  klasse: string;
  anzahl: number;
}

export interface KlassenDaten {
  klasse: string;
  /** Codes in der Reihenfolge ihrer Erzeugung */
  codes: string[];
  einschaetzungen: Record<string, Einschaetzungen>;
}

/**
 * Speicher. Es gibt bewusst keine Namen: nur Code, Klasse und Einschätzungen.
 * Die Zuordnung Code → Name liegt nur bei der Lehrperson.
 */
export interface Store {
  init(): Promise<void>;
  /** null, wenn der Code nicht existiert */
  einschaetzungenVon(code: string): Promise<Einschaetzungen | null>;
  /** false, wenn der Code nicht existiert. stufe null löscht die Einschätzung. */
  setzeEinschaetzung(code: string, kompetenz: string, stufe: Stufe | null): Promise<boolean>;
  erzeugeCodes(klasse: string, anzahl: number): Promise<string[]>;
  klassen(): Promise<KlassenInfo[]>;
  klassenDaten(klasse: string): Promise<KlassenDaten | null>;
  loescheCode(code: string): Promise<boolean>;
  loescheKlasse(klasse: string): Promise<number>;
  close(): Promise<void>;
}

/* ------------------------------------------------------------------ */
/* Datei-Speicher: für lokale Entwicklung oder Railway mit Volume       */
/* ------------------------------------------------------------------ */

type DateiInhalt = {
  version: 1;
  personen: Record<string, { klasse: string; erstellt: string; einschaetzungen: Einschaetzungen }>;
};

export class DateiStore implements Store {
  private daten: DateiInhalt = { version: 1, personen: {} };
  private schreiben: Promise<void> = Promise.resolve();

  constructor(private readonly datei: string) {}

  async init() {
    await mkdir(path.dirname(this.datei), { recursive: true });
    try {
      this.daten = JSON.parse(await readFile(this.datei, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      await this.speichern();
    }
  }

  /** Schreibvorgänge nacheinander, atomar über eine temporäre Datei. */
  private speichern(): Promise<void> {
    const inhalt = JSON.stringify(this.daten);
    this.schreiben = this.schreiben.then(async () => {
      const tmp = this.datei + ".tmp";
      await writeFile(tmp, inhalt);
      await rename(tmp, this.datei);
    });
    return this.schreiben;
  }

  async einschaetzungenVon(code: string) {
    const p = this.daten.personen[code];
    return p ? { ...p.einschaetzungen } : null;
  }

  async setzeEinschaetzung(code: string, kompetenz: string, stufe: Stufe | null) {
    const p = this.daten.personen[code];
    if (!p) return false;
    if (stufe === null) delete p.einschaetzungen[kompetenz];
    else p.einschaetzungen[kompetenz] = stufe;
    await this.speichern();
    return true;
  }

  async erzeugeCodes(klasse: string, anzahl: number) {
    const neu: string[] = [];
    const erstellt = new Date().toISOString();
    while (neu.length < anzahl) {
      const c = neuerCode();
      if (this.daten.personen[c]) continue;
      this.daten.personen[c] = { klasse, erstellt, einschaetzungen: {} };
      neu.push(c);
    }
    await this.speichern();
    return neu;
  }

  async klassen() {
    const m = new Map<string, number>();
    for (const p of Object.values(this.daten.personen)) m.set(p.klasse, (m.get(p.klasse) ?? 0) + 1);
    return [...m].map(([klasse, anzahl]) => ({ klasse, anzahl })).sort((a, b) => a.klasse.localeCompare(b.klasse, "de"));
  }

  async klassenDaten(klasse: string) {
    const eintraege = Object.entries(this.daten.personen)
      .filter(([, p]) => p.klasse === klasse)
      .sort(([, a], [, b]) => a.erstellt.localeCompare(b.erstellt));
    if (!eintraege.length) return null;
    return {
      klasse,
      codes: eintraege.map(([c]) => c),
      einschaetzungen: Object.fromEntries(eintraege.map(([c, p]) => [c, { ...p.einschaetzungen }])),
    };
  }

  async loescheCode(code: string) {
    if (!this.daten.personen[code]) return false;
    delete this.daten.personen[code];
    await this.speichern();
    return true;
  }

  async loescheKlasse(klasse: string) {
    let n = 0;
    for (const [c, p] of Object.entries(this.daten.personen)) {
      if (p.klasse === klasse) {
        delete this.daten.personen[c];
        n++;
      }
    }
    if (n) await this.speichern();
    return n;
  }

  async close() {
    await this.schreiben;
  }
}

/* ------------------------------------------------------------------ */
/* Postgres: für Railway (DATABASE_URL)                                 */
/* ------------------------------------------------------------------ */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS personen (
  code       TEXT PRIMARY KEY,
  klasse     TEXT NOT NULL,
  erstellt   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS personen_klasse ON personen (klasse);
CREATE TABLE IF NOT EXISTS einschaetzungen (
  code        TEXT NOT NULL REFERENCES personen(code) ON DELETE CASCADE,
  kompetenz   TEXT NOT NULL,
  stufe       SMALLINT NOT NULL CHECK (stufe BETWEEN 0 AND 2),
  geaendert   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (code, kompetenz)
);
`;

export class PgStore implements Store {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    const lokal = /@(localhost|127\.0\.0\.1|[\w-]+\.railway\.internal)[:/]/.test(connectionString);
    this.pool = new pg.Pool({
      connectionString,
      max: 5,
      ssl: lokal || process.env.PGSSLMODE === "disable" ? undefined : { rejectUnauthorized: false },
    });
    // Bricht die Datenbank kurz weg (Neustart, Umzug), soll die App nicht abstürzen.
    this.pool.on("error", (e) => console.error("Postgres-Verbindung verloren:", e.message));
  }

  async init() {
    await this.pool.query(SCHEMA);
  }

  async einschaetzungenVon(code: string) {
    const p = await this.pool.query("SELECT 1 FROM personen WHERE code = $1", [code]);
    if (!p.rowCount) return null;
    const r = await this.pool.query<{ kompetenz: string; stufe: number }>(
      "SELECT kompetenz, stufe FROM einschaetzungen WHERE code = $1",
      [code],
    );
    return Object.fromEntries(r.rows.map((x) => [x.kompetenz, x.stufe as Stufe]));
  }

  async setzeEinschaetzung(code: string, kompetenz: string, stufe: Stufe | null) {
    if (stufe === null) {
      const p = await this.pool.query("SELECT 1 FROM personen WHERE code = $1", [code]);
      if (!p.rowCount) return false;
      await this.pool.query("DELETE FROM einschaetzungen WHERE code = $1 AND kompetenz = $2", [code, kompetenz]);
      return true;
    }
    const r = await this.pool.query(
      `INSERT INTO einschaetzungen (code, kompetenz, stufe)
         SELECT code, $2, $3 FROM personen WHERE code = $1
       ON CONFLICT (code, kompetenz) DO UPDATE SET stufe = EXCLUDED.stufe, geaendert = now()`,
      [code, kompetenz, stufe],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async erzeugeCodes(klasse: string, anzahl: number) {
    const neu: string[] = [];
    while (neu.length < anzahl) {
      const c = neuerCode();
      const r = await this.pool.query(
        "INSERT INTO personen (code, klasse, erstellt) VALUES ($1, $2, clock_timestamp()) ON CONFLICT DO NOTHING",
        [c, klasse],
      );
      if (r.rowCount) neu.push(c);
    }
    return neu;
  }

  async klassen() {
    const r = await this.pool.query<{ klasse: string; anzahl: string }>(
      "SELECT klasse, count(*) AS anzahl FROM personen GROUP BY klasse",
    );
    return r.rows
      .map((x) => ({ klasse: x.klasse, anzahl: Number(x.anzahl) }))
      .sort((a, b) => a.klasse.localeCompare(b.klasse, "de"));
  }

  async klassenDaten(klasse: string) {
    const p = await this.pool.query<{ code: string }>(
      "SELECT code FROM personen WHERE klasse = $1 ORDER BY erstellt, code",
      [klasse],
    );
    if (!p.rowCount) return null;
    const codes = p.rows.map((x) => x.code);
    const einschaetzungen: Record<string, Einschaetzungen> = Object.fromEntries(codes.map((c) => [c, {}]));
    const r = await this.pool.query<{ code: string; kompetenz: string; stufe: number }>(
      `SELECT e.code, e.kompetenz, e.stufe FROM einschaetzungen e
         JOIN personen p ON p.code = e.code WHERE p.klasse = $1`,
      [klasse],
    );
    for (const x of r.rows) einschaetzungen[x.code][x.kompetenz] = x.stufe as Stufe;
    return { klasse, codes, einschaetzungen };
  }

  async loescheCode(code: string) {
    const r = await this.pool.query("DELETE FROM personen WHERE code = $1", [code]);
    return (r.rowCount ?? 0) > 0;
  }

  async loescheKlasse(klasse: string) {
    const r = await this.pool.query("DELETE FROM personen WHERE klasse = $1", [klasse]);
    return r.rowCount ?? 0;
  }

  async close() {
    await this.pool.end();
  }
}
