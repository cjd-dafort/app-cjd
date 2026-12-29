# Quickstart — SPEC 006.3

1. `docker compose -f infra/compose.dev.yml up -d`, API, site et backoffice (voir `web/README.md`).
2. Actions → une action → « Modifier » : changer le titre, l'aperçu suit ; passer en arabe, l'aperçu aussi.
3. Vider la description française : « Description manquante » à côté du bouton, publication bloquée.
4. Vider la description arabe et publier : l'action est sur `/fr`, absente de `/ar`.
5. Fiche → « Mettre en avant » : l'action remplacée est nommée avant, redevient une carte normale après.

Tests : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ;
`npx playwright test e2e/action-editor.spec.ts e2e/actions.spec.ts e2e/actions-list.spec.ts e2e/action-history.spec.ts e2e/media-crop.spec.ts`.
