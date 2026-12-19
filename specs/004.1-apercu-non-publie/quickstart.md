# Quickstart 004.1
1. `docker compose -f infra/compose.dev.yml up -d` (ports libres uniquement), API + site + admin.
2. Modifier l'accroche sans publier, « Aperçu » : bandeau fixe, défilement, Retour, Publier (>= 1024 px).
3. `cd web && npm run build && npm test` ; Playwright mobile + desktop.
