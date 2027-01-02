#!/usr/bin/env bash
# SPEC 024, T016 : la recette ne partage rien avec la production (US2-3 à US2-5 ; FR-009 à FR-012, FR-014 ; SC-004).
# Contrôle statique : compare la configuration résolue de compose.yml et de compose.staging.yml. N'a besoin que de Docker Compose
# et de python3 ; aucune image n'est tirée, aucun conteneur démarré.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT

printf '%s\n' STAGING_HOST=203.0.113.10 STAGING_AUTH_USER=recette 'STAGING_AUTH_HASH=hash' GHCR_COMPTE=local STAGING_COMMIT=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
  DB_PASSWORD=mot-de-passe-recette CJD_PREVIEW_SECRET=cle-recette-0123456789012345678901234567 LOG_DRIVER=json-file > "$work/recette.env"
# Valeurs de production distinctes de celles de la recette : toute fuite d'une valeur à l'autre se verrait.
sed -e 's/^DB_PASSWORD=.*/DB_PASSWORD=mot-de-passe-production/' -e 's/^CJD_PREVIEW_SECRET=.*/CJD_PREVIEW_SECRET=cle-production-0123456789012345678901234567/' \
  "$root/infra/.env.example" > "$work/prod.env"

docker compose -f "$root/infra/compose.yml" --env-file "$work/prod.env" config --format json > "$work/prod.json"
docker compose -f "$root/infra/compose.staging.yml" --env-file "$work/recette.env" config --format json > "$work/recette.json"

exec python3 - "$work" "$root" <<'PYEOF'
import json, sys

work, root = sys.argv[1], sys.argv[2]
prod = json.load(open(f"{work}/prod.json"))
rec = json.load(open(f"{work}/recette.json"))
failures = 0

def check(ok, label):
    global failures
    print(("✓ " if ok else "✗ ") + label)
    failures += 0 if ok else 1

def volumes(cfg):
    return {v.get("name", k) for k, v in (cfg.get("volumes") or {}).items()}

check(rec["name"] == "cjd-staging" and rec["name"] != prod["name"], "projet Compose distinct (cjd-staging)")
check(not (volumes(prod) & volumes(rec)), "aucun volume commun avec la production (FR-011)")
check(all(v.get("name", "").startswith("cjd-staging_") for v in (rec.get("volumes") or {}).values()),
      "volumes de recette nommés cjd-staging_* (le reset ne peut viser qu'eux)")
published = [(n, p["published"]) for n, s in rec["services"].items() for p in (s.get("ports") or [])]
check(published == [("proxy", "9091")], "seul le port 9091 du proxy est publié par la recette")
check(not ({"backup", "restore", "monitor", "mail"} & set(rec["services"])),
      "ni sauvegarde, ni restauration, ni supervision, ni serveur de messagerie (FR-014)")
api = rec["services"]["api"]["environment"]
check(api["SPRING_MAIL_HOST"] == "mailpit" and "mailpit" in rec["services"], "e-mails capturés par Mailpit (FR-009)")
check(api["SPRING_PROFILES_ACTIVE"] == "staging" and "prod" not in api["SPRING_PROFILES_ACTIVE"].split(","),
      "profil de l'API : recette, jamais prod (garde de la SPEC 025)")
check(str(api.get("CJD_DEMO_MODE")).lower() == "true", "mode démonstration actif : contenu de démonstration du site (FR-010)")
check(api.get("CJD_DEMO_LOCATIONS") == "classpath:db/demo/site,classpath:db/demo/club",
      "par défaut, la recette ne contient que des données de démonstration (FR-010 ; exception : SPEC 038)")
check("CJD_DEMO_LOCATIONS" not in prod["services"]["api"]["environment"], "aucun lot de démonstration en production")
check(api["SPRING_DATASOURCE_URL"] == "jdbc:postgresql://db:5432/cjd", "base : le db du projet recette")
text = json.dumps(rec)
check("mot-de-passe-production" not in text and "cle-production" not in text, "aucun secret de production dans la configuration de recette (FR-011)")
check("mot-de-passe-recette" not in json.dumps(prod), "aucun secret de recette dans la configuration de production")
check(all(s.get("deploy", {}).get("resources", {}).get("limits", {}).get("memory")
          and s["deploy"]["resources"]["limits"].get("cpus") for s in rec["services"].values()),
      "mémoire et CPU limités sur chaque service de recette (US2-6, SC-004)")
check("staging-edge" not in (prod.get("networks") or {}) and "staging-edge" not in (rec.get("networks") or {}),
      "aucun réseau partagé : chaque environnement a son propre Caddy")
check(not (set(prod["services"]["proxy"].get("ports") and [p["published"] for p in prod["services"]["proxy"]["ports"]] or []) & {"9091"}),
      "le port 9091 n'est pas pris par la production")
env_example = open(f"{root}/infra/.env.staging.example").read()
check(all(f"{v}=" in env_example for v in ("DB_PASSWORD", "CJD_PREVIEW_SECRET", "STAGING_ADMIN_EMAILS")),
      "modèle de variables propre à la recette")
sys.exit(1 if failures else 0)
PYEOF
