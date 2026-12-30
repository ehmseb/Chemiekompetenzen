import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { Anmeldung, Bremse } from "./auth.js";
import { bereinigeKlasse, istGueltigerCode } from "./codes.js";
import { STUNDENTAFELN, alsAnpassung, bereinigeFormulierung, geltendeListe, istStufeFuer, istThema, listeZumBearbeiten } from "./kompetenzen.js";
import type { Stufe, Store } from "./store.js";

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const COOKIE = "lp_sitzung";
const MAX_CODES_PRO_AUFRUF = 40;

export interface AppOptionen {
  store: Store;
  anmeldung: Anmeldung;
  /** Secure-Cookie nur über HTTPS (Railway: ja, lokal: nein) */
  sicher: boolean;
}

function cookieWert(req: Request, name: string): string | undefined {
  const kopf = req.headers.cookie;
  if (!kopf) return undefined;
  for (const teil of kopf.split(";")) {
    const [k, ...v] = teil.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

function ip(req: Request): string {
  return req.ip ?? "unbekannt";
}

export function erstelleApp({ store, anmeldung, sicher }: AppOptionen) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Railway steht vor der App

  // Der Code steht in der Adresse: darum nie als Referrer weitergeben.
  app.use((_req, res, next) => {
    res.set({
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    next();
  });

  app.use(express.json({ limit: "10kb" }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const seite = (datei: string) => (_req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    res.sendFile(path.join(PUBLIC, datei));
  };

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/", seite("index.html"));
  app.get("/k/:code", seite("schueler.html"));
  app.get("/lehrperson", seite("lehrperson.html"));
  app.get("/kompetenzen.json", async (_req, res) => {
    const liste = geltendeListe(await store.anpassungen());
    res.set("Cache-Control", "no-cache");
    res.json(liste);
  });
  app.use(express.static(PUBLIC, { index: false, maxAge: "1h" }));

  /* --------------------------- SchülerInnen --------------------------- */

  // Wer viele falsche Codes ausprobiert, wird gebremst.
  const fehlversuche = new Bremse(30, 10 * 60 * 1000);

  const schuelerCode = (req: Request, res: Response, next: NextFunction) => {
    if (fehlversuche.gesperrt(ip(req))) {
      res.status(429).json({ fehler: "Zu viele Versuche. Bitte später nochmals." });
      return;
    }
    if (!istGueltigerCode(req.params.code)) {
      fehlversuche.zaehle(ip(req));
      res.status(404).json({ fehler: "Diesen Link gibt es nicht." });
      return;
    }
    next();
  };

  app.get("/api/sus/:code", schuelerCode, async (req, res) => {
    const p = await store.person(req.params.code as string);
    if (!p) {
      fehlversuche.zaehle(ip(req));
      res.status(404).json({ fehler: "Diesen Link gibt es nicht." });
      return;
    }
    res.json(p);
  });

  app.put("/api/sus/:code/:kompetenz", schuelerCode, async (req, res) => {
    const kompetenz = req.params.kompetenz as string;
    const stufe = req.body?.stufe;
    if (!geltendeListe(await store.anpassungen()).kompetenzen.some((k) => k.id === kompetenz)) {
      res.status(400).json({ fehler: "Unbekannte Kompetenz." });
      return;
    }
    if (!(stufe === null || stufe === 0 || stufe === 1 || stufe === 2)) {
      res.status(400).json({ fehler: "Stufe muss 0, 1, 2 oder null sein." });
      return;
    }
    const ok = await store.setzeEinschaetzung(req.params.code as string, kompetenz, stufe as Stufe | null);
    if (!ok) {
      fehlversuche.zaehle(ip(req));
      res.status(404).json({ fehler: "Diesen Link gibt es nicht." });
      return;
    }
    res.json({ ok: true });
  });

  /* ---------------------------- Lehrperson ---------------------------- */

  const loginBremse = new Bremse(10, 15 * 60 * 1000);

  app.post("/api/lp/anmelden", (req, res) => {
    if (loginBremse.gesperrt(ip(req))) {
      res.status(429).json({ fehler: "Zu viele Versuche. Bitte in 15 Minuten nochmals." });
      return;
    }
    if (!anmeldung.pruefePasswort(req.body?.passwort)) {
      loginBremse.zaehle(ip(req));
      res.status(401).json({ fehler: "Passwort stimmt nicht." });
      return;
    }
    const { token, maxAgeMs } = anmeldung.neueSitzung();
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: "strict", secure: sicher, maxAge: maxAgeMs, path: "/" });
    res.json({ ok: true });
  });

  app.post("/api/lp/abmelden", (_req, res) => {
    res.clearCookie(COOKIE, { path: "/" });
    res.json({ ok: true });
  });

  const nurLehrperson = (req: Request, res: Response, next: NextFunction) => {
    if (!anmeldung.pruefeSitzung(cookieWert(req, COOKIE))) {
      res.status(401).json({ fehler: "Bitte anmelden." });
      return;
    }
    next();
  };

  app.get("/api/lp/sitzung", nurLehrperson, (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/lp/klassen", nurLehrperson, async (_req, res) => {
    res.json({ klassen: await store.klassen() });
  });

  app.post("/api/lp/klassen", nurLehrperson, async (req, res) => {
    const klasse = bereinigeKlasse(req.body?.klasse);
    const anzahl = req.body?.anzahl;
    if (!klasse) {
      res.status(400).json({ fehler: "Klasse: 1 bis 30 Zeichen, nur Buchstaben, Ziffern, Leerzeichen und . _ - ( )" });
      return;
    }
    if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > MAX_CODES_PRO_AUFRUF) {
      res.status(400).json({ fehler: `Anzahl: 1 bis ${MAX_CODES_PRO_AUFRUF}` });
      return;
    }
    // Eine Klasse hat nie zwei Stundentafeln: Weitere Links übernehmen die bestehende.
    const gewaehlt = req.body?.stundentafel;
    const bestehend = await store.stundentafelVon(klasse);
    if (bestehend === null ? !STUNDENTAFELN.has(gewaehlt) : gewaehlt !== undefined && !STUNDENTAFELN.has(gewaehlt)) {
      res.status(400).json({ fehler: "Bitte die Stundentafel wählen." });
      return;
    }
    if (bestehend !== null && gewaehlt !== undefined && gewaehlt !== bestehend) {
      res.status(409).json({ fehler: "Diese Klasse gibt es schon mit der anderen Stundentafel." });
      return;
    }
    const stundentafel = bestehend ?? (gewaehlt as string);
    res.status(201).json({ klasse, stundentafel, codes: await store.erzeugeCodes(klasse, anzahl, stundentafel) });
  });

  app.get("/api/lp/klassen/:klasse", nurLehrperson, async (req, res) => {
    const d = await store.klassenDaten(req.params.klasse as string);
    if (!d) {
      res.status(404).json({ fehler: "Diese Klasse gibt es nicht." });
      return;
    }
    res.json(d);
  });

  app.delete("/api/lp/klassen/:klasse", nurLehrperson, async (req, res) => {
    res.json({ geloescht: await store.loescheKlasse(req.params.klasse as string) });
  });

  app.delete("/api/lp/codes/:code", nurLehrperson, async (req, res) => {
    const ok = istGueltigerCode(req.params.code) && (await store.loescheCode(req.params.code));
    res.status(ok ? 200 : 404).json({ ok });
  });

  /* Kompetenzen bearbeiten: docs/konzepte/kompetenzen-bearbeiten.md */

  const UNGUELTIG = "Bitte einen Text (5 bis 600 Zeichen) und eine passende Stufe angeben.";

  app.get("/api/lp/kompetenzen", nurLehrperson, async (_req, res) => {
    res.json({ kompetenzen: listeZumBearbeiten(await store.anpassungen()) });
  });

  app.post("/api/lp/kompetenzen", nurLehrperson, async (req, res) => {
    const thema_id = req.body?.thema_id;
    const stufe = req.body?.stufe;
    const formulierung = bereinigeFormulierung(req.body?.formulierung);
    if (!istThema(thema_id) || !formulierung || !istStufeFuer(thema_id, stufe)) {
      res.status(400).json({ fehler: UNGUELTIG });
      return;
    }
    res.status(201).json({ id: await store.erzeugeKompetenz({ thema_id, formulierung, stufe }) });
  });

  app.put("/api/lp/kompetenzen/:id", nurLehrperson, async (req, res) => {
    const id = req.params.id as string;
    const k = listeZumBearbeiten(await store.anpassungen()).find((x) => x.id === id);
    if (!k) {
      res.status(404).json({ fehler: "Diese Kompetenz gibt es nicht." });
      return;
    }
    const stufe = req.body?.stufe;
    const entfernt = req.body?.entfernt;
    const formulierung = bereinigeFormulierung(req.body?.formulierung);
    if (!formulierung || !istStufeFuer(k.thema_id, stufe) || typeof entfernt !== "boolean") {
      res.status(400).json({ fehler: UNGUELTIG });
      return;
    }
    const a = alsAnpassung(id, { formulierung, stufe, entfernt }, k.thema_id);
    if (a) await store.speichereAnpassung(a);
    else await store.loescheAnpassung(id);
    res.json({ ok: true });
  });

  app.get("/api/lp/qr/:code", nurLehrperson, async (req, res) => {
    if (!istGueltigerCode(req.params.code)) {
      res.status(404).end();
      return;
    }
    const link = `${req.protocol}://${req.get("host")}/k/${req.params.code}`;
    const svg = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    res.type("image/svg+xml").set("Cache-Control", "private, max-age=86400").send(svg);
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ fehler: "Nicht gefunden." });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    if (res.headersSent) return;
    const status = (err as { status?: number }).status;
    res.status(status && status < 500 ? status : 500).json({ fehler: "Serverfehler." });
  });

  return app;
}
