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

if ((failures > 0)); then exit 1; fi
