# Image cjd-backup (SPEC 012, R-09) : pg_dump / pg_restore à la version du serveur PostgreSQL, plus age (chiffrement),
# rclone (copie hors serveur), GNU tar, zstd, curl, jq. crond de BusyBox pour la planification.
FROM postgres:18.6-alpine
RUN apk add --no-cache bash age rclone tar zstd curl jq findutils coreutils tzdata sqlite
COPY lib.sh retention.sh backup.sh restore.sh heartbeat.sh entrypoint.sh /opt/backup/
ENTRYPOINT ["/opt/backup/entrypoint.sh"]
CMD ["cron"]
