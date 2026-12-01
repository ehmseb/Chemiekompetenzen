import path from "node:path";
import { erstelleApp } from "./app.js";
import { Anmeldung } from "./auth.js";
import { DateiStore, PgStore, type Store } from "./store.js";

const passwort = process.env.LP_PASSWORT;
if (!passwort) {
  console.error("LP_PASSWORT fehlt. Bitte als Umgebungsvariable setzen (mindestens 10 Zeichen).");
  process.exit(1);
}

const store: Store = process.env.DATABASE_URL
  ? new PgStore(process.env.DATABASE_URL)
  : new DateiStore(path.resolve(process.env.DATA_DIR ?? "data", "einschaetzungen.local.json"));

await store.init();

const app = erstelleApp({
  store,
  anmeldung: new Anmeldung(passwort, process.env.SESSION_SECRET),
  sicher: process.env.NODE_ENV === "production" || !!process.env.RAILWAY_ENVIRONMENT,
});

const port = Number(process.env.PORT ?? 3000);
const server = app.listen(port, () => {
  console.log(`Kompetenzraster läuft auf Port ${port} (Speicher: ${process.env.DATABASE_URL ? "Postgres" : "Datei"})`);
});

const beenden = () => server.close(() => store.close().then(() => process.exit(0)));
process.on("SIGTERM", beenden);
process.on("SIGINT", beenden);
