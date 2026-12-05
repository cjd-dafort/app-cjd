#!/usr/bin/env bash
# SPEC 012, FR-011 à FR-016 : aller-retour sauvegarde → restauration dans la seule image cjd-backup (qui est une image
# PostgreSQL) : base démarrée dans le conteneur, destination rclone locale, clé age de test. Vérifie le chiffrement,
# le manifeste, la copie hors serveur, le refus sur pile non vide, la détection d'une empreinte fausse et la
# restauration fidèle de la base et du dossier private/.
#   infra/tests/backup-roundtrip.sh [image]   (défaut : construit infra/backup sous cjd-backup:test)
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
image="${1:-cjd-backup:test}"
if [[ -z "${1:-}" ]]; then docker build -q -t "$image" "$root/infra/backup" >/dev/null; fi

docker run --rm -i --entrypoint bash -e DB_PASSWORD=test "$image" -s <<'SCENARIO'
set -euo pipefail
ok() { echo "✓ $1"; }
ko() { echo "✗ $1"; exit 1; }
export PGHOST=/var/run/postgresql PGUSER=postgres PGDATABASE=cjd
export BACKUP_DIR=/backups BACKUP_REMOTE=/remote DATA_MEDIA=/data/media DATA_MAIL=/data/mail DATA_KUMA=/data/kuma
export AGE_KEY_FILE=/run/age.key APP_VERSION=9.9.9
mkdir -p /backups /remote /data/media/private /data/mail /data/kuma /run/postgresql
chown postgres /run/postgresql
su postgres -c 'initdb -D /tmp/pg >/dev/null && pg_ctl -D /tmp/pg -l /tmp/pg.log -o "-c listen_addresses=" start >/dev/null'
su postgres -c 'createdb cjd && psql -q -d cjd -c "create table news (id int primary key, title text); insert into news values (1, '"'"'Bonjour'"'"');"'
age-keygen -o /run/age.key 2>/dev/null
export BACKUP_AGE_RECIPIENT="$(age-keygen -y /run/age.key)"
echo "original" > /data/media/private/temoin.jpg
echo "photo" > /data/media/photo.webp
echo "boite" > /data/mail/inbox
echo "kuma" > /data/kuma/notes.txt
sqlite3 /data/kuma/kuma.db "pragma journal_mode=wal; create table monitor (name text); insert into monitor values ('site');" >/dev/null
# Une connexion garde la base ouverte (fichiers -wal et -shm présents) avec une écriture non reportée, comme Kuma.
{ echo "pragma wal_autocheckpoint=0; insert into monitor values ('api');"; sleep 600; } | sqlite3 /data/kuma/kuma.db &
kuma_writer=$!
for _ in $(seq 1 20); do [[ -s /data/kuma/kuma.db-wal ]] && break; sleep 0.2; done
[[ -s /data/kuma/kuma.db-wal ]] || ko "préparation : WAL de supervision absent"

/opt/backup/backup.sh > /tmp/backup.log 2>&1 || { cat /tmp/backup.log; ko "sauvegarde"; }
day="$(date +%Y-%m-%d)"
[[ -f "/backups/$day/manifest.json" && -f "/remote/$day/manifest.json" ]] && ok "sauvegarde locale et hors serveur, avec manifeste" || ko "manifeste"
[[ "$(jq -r .appVersion "/backups/$day/manifest.json")" == 9.9.9 && "$(jq '.files | length' "/backups/$day/manifest.json")" == 4 ]] && ok "manifeste : version et 4 fichiers" || ko "contenu du manifeste"
! grep -q "original" -r "/remote/$day" && ok "contenu chiffré (texte en clair introuvable)" || ko "chiffrement"
! grep -q "test" /tmp/backup.log && ok "journal sans secret" || ko "secret dans le journal"

set +e
/opt/backup/restore.sh latest > /tmp/r.log 2>&1; code=$?
set -e
[[ $code -eq 1 ]] && grep -q "relancer avec --force" /tmp/r.log && ok "pile non vide : refus (code 1)" || { cat /tmp/r.log; ko "refus sur pile non vide"; }

# Sinistre : base et volumes perdus.
su postgres -c 'psql -q -d cjd -c "drop table news;"'
pkill -f "sleep 600" 2>/dev/null || true; kill "$kuma_writer" 2>/dev/null || true; sleep 0.5
find /data/media /data/mail /data/kuma -mindepth 1 -delete
/opt/backup/restore.sh latest > /tmp/r.log 2>&1 || { cat /tmp/r.log; ko "restauration"; }
[[ "$(su postgres -c 'psql -tA -d cjd -c "select title from news where id = 1"')" == Bonjour ]] && ok "base restaurée" || ko "base"
[[ "$(cat /data/media/private/temoin.jpg)" == original && -f /data/media/photo.webp ]] && ok "media restauré, private/ compris" || ko "media"
[[ "$(cat /data/mail/inbox)" == boite && "$(cat /data/kuma/notes.txt)" == kuma ]] && ok "messagerie et supervision restaurées" || ko "volumes"
[[ "$(sqlite3 /data/kuma/kuma.db 'pragma integrity_check; select group_concat(name) from (select name from monitor order by name);')" == $'ok\napi,site' ]] \
  && [[ ! -e /data/kuma/kuma.db-wal ]] && ok "base de supervision : instantané cohérent, écriture du WAL comprise" || ko "base de supervision"
grep -q "terminée en" /tmp/r.log && ok "durée affichée" || ko "durée"

# Archive altérée : refus avant toute écriture.
printf 'x' >> "/remote/$day/media.tar.zst.age"
set +e
/opt/backup/restore.sh "$day" --force > /tmp/r.log 2>&1; code=$?
set -e
[[ $code -eq 2 ]] && grep -q "Empreinte fausse" /tmp/r.log && ok "empreinte fausse : refus (code 2)" || { cat /tmp/r.log; ko "empreinte"; }

# Clé absente.
mv /run/age.key /run/age.key.bak
set +e; /opt/backup/restore.sh latest --from-local --force > /tmp/r.log 2>&1; code=$?; set -e
[[ $code -eq 1 ]] && ok "clé absente : refus (code 1)" || ko "clé absente"
mv /run/age.key.bak /run/age.key

# Planification réelle : crond (BusyBox) doit lancer la sauvegarde avec tout son environnement.
rm -rf "/backups/$day" "/remote/$day"
BACKUP_CRON="* * * * *" /opt/backup/entrypoint.sh cron > /tmp/cron.log 2>&1 &
for _ in $(seq 1 90); do [[ -f "/backups/$day/manifest.json" ]] && break; sleep 1; done
[[ -f "/backups/$day/manifest.json" && -f "/remote/$day/manifest.json" ]] && ok "sauvegarde lancée par crond" \
  || { cat /tmp/cron.log; ko "crond n'a pas lancé la sauvegarde"; }
pkill crond 2>/dev/null || true

# Sauvegarde en échec (FR-020, FR-014) : code 2, aucun signal de vie (la supervision alerte d'elle-même), aucun
# manifeste distant, et aucune purge des anciennes sauvegardes. Un faux « curl » note tout appel au signal de vie.
mkdir -p /tmp/bin
printf '#!/bin/sh\necho "$*" >> /tmp/push.log\n' > /tmp/bin/curl && chmod +x /tmp/bin/curl
old_day="$(date -d '-20 days' +%Y-%m-%d)"
for dir in "/backups/$old_day" "/remote/$old_day"; do mkdir -p "$dir" && echo '{}' > "$dir/manifest.json"; done
rm -rf "/backups/$day" "/remote/$day"
for case in "copie hors serveur:BACKUP_REMOTE=/etc/hostname/impossible" "dossier absent:DATA_MAIL=/nulle-part"; do
  label="${case%%:*}"
  : > /tmp/push.log
  set +e
  env PATH="/tmp/bin:$PATH" BACKUP_PUSH_URL=https://push.example/abc "${case#*:}" /opt/backup/backup.sh > /tmp/fail.log 2>&1
  code=$?
  set -e
  [[ $code -eq 2 ]] && grep -q "ÉCHEC" /tmp/fail.log && ok "échec ($label) : code 2" || { cat /tmp/fail.log; ko "échec ($label)"; }
  [[ ! -s /tmp/push.log ]] && ok "échec ($label) : aucun signal de vie" || ko "signal de vie envoyé malgré l'échec ($label)"
  [[ ! -f "/remote/$day/manifest.json" ]] && ok "échec ($label) : aucun manifeste distant" || ko "manifeste distant ($label)"
  [[ -f "/backups/$old_day/manifest.json" && -f "/remote/$old_day/manifest.json" ]] \
    && ok "échec ($label) : aucune purge (sauvegarde de 20 jours gardée)" || ko "purge malgré l'échec ($label)"
done
SCENARIO
echo "Aller-retour sauvegarde / restauration conforme."
