import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { KOMPETENZEN_PFAD } from "../src/kompetenzen.js";

// Regeln zur Datenbanksicherung (docs/deployment-workflow.md, Abschnitt Sicherung). Ersatzprogramme
// für aws, pg_dump und psql; der Bucket ist ein Ordner. Der volle Weg mit echter Datenbank wird
// von Hand geprüft (docs/tests/teststrategie.md).

const SKRIPT = path.resolve(path.dirname(KOMPETENZEN_PFAD), "../db-backup/backup.sh");
let dir: string, bucket: string;
const tag = (vorTagen: number) => new Date(Date.now() - vorTagen * 86400000).toISOString().slice(0, 10).replaceAll("-", "");

function starte(env: Record<string, string>) {
  return new Promise<{ code: number; text: string }>((fertig) => {
    execFile("sh", [SKRIPT], {
      env: { PATH: `${dir}/bin:${process.env.PATH}`, BUCKET_DIR: bucket, BUCKET: "b", ENDPOINT: "http://s3", DATABASE_URL: "postgresql://x", ...env },
    }, (e, out, err) => fertig({ code: e ? Number(e.code) : 0, text: out + err }));
  });
}

describe("Datenbanksicherung", () => {
  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "kr-sicherung-"));
    bucket = path.join(dir, "bucket");
    await mkdir(path.join(dir, "bin"));
    await mkdir(bucket);
    const programm = async (name: string, text: string) => {
      await writeFile(path.join(dir, "bin", name), "#!/bin/sh\n" + text);
      await chmod(path.join(dir, "bin", name), 0o755);
    };
    await programm("aws", `
case "$2" in
  cp) case "$3" in s3://*) cp "$BUCKET_DIR/$(basename "$3")" "$4" ;; *) cp "$3" "$BUCKET_DIR/$(basename "$4")" ;; esac ;;
  ls) for f in "$BUCKET_DIR"/*; do echo "2026-01-01 00:00:00 1 $(basename "$f")"; done ;;
  rm) rm "$BUCKET_DIR/$(basename "$3")" ;;
esac`);
    await programm("pg_dump", `[ -z "$DUMP_FEHLER" ] || exit 1
for a in "$@"; do case "$a" in --file=*) echo dump > "\${a#--file=}" ;; esac; done`);
    // Nur Abfragen (-c) sind erlaubt; Einspielen (-f) wird vermerkt.
    await programm("psql", `case "$*" in *" -f "*) touch "$BUCKET_DIR/../eingespielt" ;; *) echo f ;; esac`);
    await programm("pg_restore", `case "$1" in --list) echo "1; TABLE public personen app" ;; *) echo halb; exit 1 ;; esac`);
  });
  after(() => rm(dir, { recursive: true }));

  test("sichert und löscht nur Sicherungen, die älter als 30 Tage sind", async () => {
    const alt = `backup-${tag(40)}-030000.dump`, jung = `backup-${tag(20)}-030000.dump`;
    for (const f of [alt, jung, "andere-datei.txt"]) await writeFile(path.join(bucket, f), "x");
    const r = await starte({});
    assert.equal(r.code, 0, r.text);
    const da = await readdir(bucket);
    assert.ok(!da.includes(alt));
    assert.ok(da.includes(jung) && da.includes("andere-datei.txt"));
    assert.equal(da.filter((f) => f.startsWith(`backup-${tag(0)}`)).length, 1);
  });

  test("scheitert die Sicherung, wird nichts gelöscht und der Lauf ist rot", async () => {
    const alt = `backup-${tag(50)}-030000.dump`;
    await writeFile(path.join(bucket, alt), "x");
    assert.notEqual((await starte({ DUMP_FEHLER: "1" })).code, 0);
    assert.ok((await readdir(bucket)).includes(alt));
  });

  test("Zurückspielen nur mit gültigem Namen und Bestätigung", async () => {
    const datei = `backup-${tag(1)}-030000.dump`;
    for (const env of [
      { RESTORE_FILE: "irgendwas" }, { RESTORE_FILE: datei }, { RESTORE_FILE: datei, RESTORE_CONFIRM: "ja" },
    ] as Record<string, string>[]) {
      const r = await starte(env);
      assert.equal(r.code, 1, r.text);
      assert.match(r.text, /RESTORE_(FILE|CONFIRM) muss/);
    }
  });

  test("eine beschädigte Sicherung wird nicht eingespielt", async () => {
    const datei = `backup-${tag(2)}-030000.dump`;
    await writeFile(path.join(bucket, datei), "x");
    assert.notEqual((await starte({ RESTORE_FILE: datei, RESTORE_CONFIRM: datei })).code, 0);
    assert.ok(!(await readdir(dir)).includes("eingespielt"));
  });
});
