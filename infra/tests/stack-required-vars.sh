#!/usr/bin/env bash
# SPEC 012, US4-2 et FR-002 : sans une variable obligatoire, la pile refuse de démarrer et nomme la variable,
# sans afficher aucune autre valeur. N'a besoin que de Docker Compose (aucune image n'est tirée : le refus
# a lieu à l'interpolation du fichier).
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
failures=0

for variable in DB_PASSWORD CJD_PREVIEW_SECRET DOMAINE VERSION; do
  grep -v "^${variable}=" "$root/infra/.env.example" > "$work/env"
  # Valeur reconnaissable pour vérifier qu'aucun secret n'est recopié dans le message.
  sed -i 's/^MAIL_PASSWORD=.*/MAIL_PASSWORD=valeur-a-ne-jamais-afficher/' "$work/env"
  if output="$(docker compose -f "$root/infra/compose.yml" --env-file "$work/env" up --no-start 2>&1)"; then
    echo "✗ $variable absente : la pile a été acceptée"; failures=$((failures + 1)); continue
  fi
  if grep -q "required variable $variable is missing" <<<"$output" \
    && ! grep -q "valeur-a-ne-jamais-afficher" <<<"$output"; then
    echo "✓ $variable absente : démarrage refusé, variable nommée"
  else
    echo "✗ $variable absente : message inattendu : $output"; failures=$((failures + 1))
  fi
done

# SPEC 024 : la recette refuse aussi de démarrer sans sa variable obligatoire, en la nommant. Seule STAGING_COMMIT
# manque : s'il en manquait plusieurs, Compose nommerait l'une d'elles au hasard.
printf '%s\n' DOMAINE=cjd.example.mr GHCR_COMPTE=local DB_PASSWORD=x CJD_PREVIEW_SECRET=y \
  STAGING_HOST=recette.example.mr STAGING_AUTH_USER=u STAGING_AUTH_HASH=h > "$work/recette.env"
if output="$(docker compose -f "$root/infra/compose.staging.yml" --env-file "$work/recette.env" config 2>&1)"; then
  echo "✗ STAGING_COMMIT absente : la recette a été acceptée"; failures=$((failures + 1))
elif grep -q "required variable STAGING_COMMIT is missing" <<<"$output"; then
  echo "✓ STAGING_COMMIT absente : démarrage de la recette refusé, variable nommée"
else
  echo "✗ STAGING_COMMIT absente : message inattendu : $output"; failures=$((failures + 1))
fi

# SPEC 024 : la production, elle, n'exige aucune variable de recette (constitution VIII).
if output="$(docker compose -f "$root/infra/compose.yml" --env-file "$root/infra/.env.example" config -q 2>&1)"; then
  echo "✓ production : aucune variable STAGING_* requise"
else
  echo "✗ production : démarrage dépendant de la recette : $output"; failures=$((failures + 1))
fi

if ((failures > 0)); then exit 1; fi
