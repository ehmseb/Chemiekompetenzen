#!/bin/sh
# Spielt eine Sicherung zurück. Wird von backup.sh gestartet, wenn RESTORE_FILE gesetzt ist.
#
#   RESTORE_FILE      «list» zeigt die Sicherungen, sonst der Dateiname
#   RESTORE_CONFIRM   muss gleich RESTORE_FILE sein, sonst geschieht nichts
#
# Der Dienst läuft nach Zeitplan. Eine vergessene Variable darf die Datenbank nicht jede Nacht
# überschreiben: Jede Datei wird höchstens einmal zurückgespielt (Tabelle wiederherstellungen),
# danach läuft wieder die normale Sicherung.
set -eu
HIER=$(dirname "$0")

if [ "$RESTORE_FILE" = "list" ]; then
  echo "Vorhandene Sicherungen (Datum, Zeit, Bytes, Name):"
  aws s3 ls "s3://$BUCKET/" --endpoint-url "$ENDPOINT"
  exec env -u RESTORE_FILE "$HIER/backup.sh"
fi
if ! echo "$RESTORE_FILE" | grep -Eq '^backup-[0-9]{8}-[0-9]{6}\.dump$'; then
  echo "RESTORE_FILE muss backup-JJJJMMTT-HHMMSS.dump heissen." >&2; exit 1
fi
if [ "${RESTORE_CONFIRM:-}" != "$RESTORE_FILE" ]; then
  echo "Nicht zurückgespielt: RESTORE_CONFIRM muss gleich RESTORE_FILE sein." >&2; exit 1
fi

sql() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qtA -c "$1"; }
if [ "$(sql "SELECT to_regclass('public.wiederherstellungen') IS NOT NULL")" = "t" ] &&
   [ "$(sql "SELECT count(*) FROM public.wiederherstellungen WHERE datei = '$RESTORE_FILE'")" != "0" ]; then
  echo "$RESTORE_FILE wurde schon zurückgespielt. RESTORE_FILE und RESTORE_CONFIRM bitte löschen." >&2
  exec env -u RESTORE_FILE "$HIER/backup.sh"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
aws s3 cp "s3://$BUCKET/$RESTORE_FILE" "$TMP/dump" --endpoint-url "$ENDPOINT"
pg_restore --list "$TMP/dump" > "$TMP/inhalt"
if ! grep -q "TABLE public personen " "$TMP/inhalt"; then
  echo "Nicht zurückgespielt: Die Sicherung enthält keine Tabelle personen." >&2; exit 1
fi

# Zuerst ganz auspacken: Eine beschädigte Datei bricht hier ab, bevor etwas gelöscht wird.
pg_restore --no-owner --file="$TMP/daten.sql" "$TMP/dump"

# Alles in einer Transaktion: Scheitert etwas, bleibt die Datenbank, wie sie war.
{
  echo "SET client_min_messages TO warning; DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
  sed '/^CREATE SCHEMA public;$/d' "$TMP/daten.sql"
  echo "CREATE TABLE IF NOT EXISTS public.wiederherstellungen (datei TEXT NOT NULL, am TIMESTAMPTZ NOT NULL DEFAULT now());"
  echo "INSERT INTO public.wiederherstellungen (datei) VALUES ('$RESTORE_FILE');"
} > "$TMP/sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q --single-transaction -f "$TMP/sql" > /dev/null
echo "Zurückgespielt: $RESTORE_FILE, $(sql "SELECT count(*) FROM public.personen") Links."
echo "Jetzt RESTORE_FILE und RESTORE_CONFIRM löschen und die App neu starten."
