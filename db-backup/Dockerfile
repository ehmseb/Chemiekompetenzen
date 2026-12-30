# Nächtliche Sicherung der Datenbank, siehe docs/deployment-workflow.md, Abschnitt Sicherung.
# Die Postgres-Version muss mindestens so neu sein wie die der Datenbank (Production: 18).
FROM postgres:18-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends awscli ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY backup.sh restore.sh /
RUN chmod +x /backup.sh /restore.sh
CMD ["/backup.sh"]
