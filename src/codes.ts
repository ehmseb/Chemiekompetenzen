import { randomInt } from "node:crypto";

/** Ohne leicht verwechselbare Zeichen (0/o, 1/l/i). 31 Zeichen. */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const CODE_LAENGE = 12; // 31^12 ≈ 7.9e17, rund 59 Bit Zufall

export function neuerCode(): string {
  let s = "";
  for (let i = 0; i < CODE_LAENGE; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

export function istGueltigerCode(code: unknown): code is string {
  return typeof code === "string" && code.length === CODE_LAENGE && [...code].every((c) => ALPHABET.includes(c));
}

/** Klassenbezeichnung: kurz, ohne Sonderzeichen, die in CSV oder HTML stören. */
export function bereinigeKlasse(k: unknown): string | null {
  if (typeof k !== "string") return null;
  const s = k.trim().replace(/\s+/g, " ");
  if (s.length < 1 || s.length > 30) return null;
  if (!/^[\p{L}\p{N} ._\-()]+$/u.test(s)) return null;
  return s;
}
