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
echo "kuma" > /data/kuma/kuma.db
ok() { echo "✓ $1"; }
ko() { echo "✗ $1"; exit 1; }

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
find /data/media /data/mail /data/kuma -mindepth 1 -delete
/opt/backup/restore.sh latest > /tmp/r.log 2>&1 || { cat /tmp/r.log; ko "restauration"; }
[[ "$(su postgres -c 'psql -tA -d cjd -c "select title from news where id = 1"')" == Bonjour ]] && ok "base restaurée" || ko "base"
[[ "$(cat /data/media/private/temoin.jpg)" == original && -f /data/media/photo.webp ]] && ok "media restauré, private/ compris" || ko "media"
[[ "$(cat /data/mail/inbox)" == boite && "$(cat /data/kuma/kuma.db)" == kuma ]] && ok "messagerie et supervision restaurées" || ko "volumes"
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
SCENARIO
echo "Aller-retour sauvegarde / restauration conforme."
