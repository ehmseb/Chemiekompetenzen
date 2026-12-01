import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const SITZUNG_DAUER_MS = 12 * 60 * 60 * 1000; // 12 Stunden

function gleich(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export class Anmeldung {
  private readonly geheimnis: Buffer;

  constructor(
    private readonly passwort: string,
    geheimnis?: string,
  ) {
    if (passwort.length < 10) throw new Error("LP_PASSWORT muss mindestens 10 Zeichen lang sein.");
    // Ohne festes Geheimnis gilt eine Anmeldung nur bis zum nächsten Neustart.
    this.geheimnis = geheimnis ? Buffer.from(geheimnis) : randomBytes(32);
  }

  pruefePasswort(eingabe: unknown): boolean {
    return typeof eingabe === "string" && gleich(eingabe, this.passwort);
  }

  private signiere(nutzlast: string): string {
    return createHmac("sha256", this.geheimnis).update(nutzlast).digest("base64url");
  }

  neueSitzung(jetzt = Date.now()): { token: string; maxAgeMs: number } {
    const ablauf = String(jetzt + SITZUNG_DAUER_MS);
    return { token: `${ablauf}.${this.signiere(ablauf)}`, maxAgeMs: SITZUNG_DAUER_MS };
  }

  pruefeSitzung(token: string | undefined, jetzt = Date.now()): boolean {
    if (!token) return false;
    const [ablauf, sig] = token.split(".");
    if (!ablauf || !sig || !/^\d+$/.test(ablauf)) return false;
    if (!gleich(sig, this.signiere(ablauf))) return false;
    return Number(ablauf) > jetzt;
  }
}

/** Einfache Begrenzung pro IP und Zeitfenster, nur im Arbeitsspeicher. */
export class Bremse {
  private zaehler = new Map<string, { n: number; bis: number }>();

  constructor(
    private readonly max: number,
    private readonly fensterMs: number,
  ) {}

  /** true, wenn die IP schon zu viele Versuche hatte */
  gesperrt(ip: string, jetzt = Date.now()): boolean {
    const z = this.zaehler.get(ip);
    return !!z && z.bis > jetzt && z.n >= this.max;
  }

  zaehle(ip: string, jetzt = Date.now()): void {
    const z = this.zaehler.get(ip);
    if (!z || z.bis <= jetzt) this.zaehler.set(ip, { n: 1, bis: jetzt + this.fensterMs });
    else z.n++;
    if (this.zaehler.size > 10_000) {
      for (const [k, v] of this.zaehler) if (v.bis <= jetzt) this.zaehler.delete(k);
    }
  }
}
