#!/bin/sh
# Sichert die Datenbank mit pg_dump in einen S3-Speicher und löscht alte Sicherungen.
# Läuft einmal durch und beendet sich (geplanter Dienst).
#
#   DATABASE_URL            zu sichernde Datenbank
#   BUCKET, ENDPOINT        S3-Speicher
#   AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION   Zugang dazu
#   BACKUP_RETENTION_DAYS   optional, Standard 30
#   RESTORE_FILE            gesetzt: zurückspielen statt sichern (restore.sh)
set -eu
HIER=$(dirname "$0")
if [ -n "${RESTORE_FILE:-}" ]; then exec "$HIER/restore.sh"; fi

TAGE="${BACKUP_RETENTION_DAYS:-30}"
DATEI="backup-$(date -u +%Y%m%d-%H%M%S).dump"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Sichere die Datenbank ..."
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="$TMP/$DATEI"
aws s3 cp "$TMP/$DATEI" "s3://$BUCKET/$DATEI" --endpoint-url "$ENDPOINT"
echo "Gespeichert: $DATEI"

# Erst nach dem Hochladen aufräumen. Das Alter steht im Dateinamen.
GRENZE=$(date -u -d "$TAGE days ago" +%Y%m%d)
aws s3 ls "s3://$BUCKET/" --endpoint-url "$ENDPOINT" > "$TMP/liste"
awk '{print $4}' "$TMP/liste" | grep -E '^backup-[0-9]{8}-[0-9]{6}\.dump$' | while read -r name; do
  tag=$(echo "$name" | cut -c8-15)
  if [ "$tag" -lt "$GRENZE" ]; then
    echo "Lösche alte Sicherung: $name"
    aws s3 rm "s3://$BUCKET/$name" --endpoint-url "$ENDPOINT"
  fi
done
echo "Fertig."
