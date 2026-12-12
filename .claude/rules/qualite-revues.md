# Qualité, tests et revues

S'applique à tout le dépôt.

## Mobile et desktop à égalité (constitution II)

- Chaque écran a une maquette mobile (390 px, `BO-Mobile-*`) ET desktop (1440 px, `BO-PC-*`), livrées, testées et
  acceptées ensemble ; bascule à 1024 px ; aucun défilement horizontal de 360 à 1920 px.
- E2E Playwright en format mobile ET desktop ; Lighthouse « mobile 4G lente » ET « desktop » (LCP < 2,5 s,
  accessibilité ≥ 95) ; backoffice installable (PWA). Un écran n'est fini que dans les deux formats.

## Tests

- Chaque scénario d'acceptation d'une spec devient un test (JUnit/Testcontainers côté API, Vitest/Playwright côté
  front).
- Avant de déclarer une tâche finie : `./mvnw verify` et/ou `npm run build && npm test` passent.
- Garde-fous d'écriture de l'assistant : `node --test '.claude/hooks/tests/*.test.mjs'` (lancé en CI).

## Revues avant fusion

- Lancer les sous-agents de `.claude/agents/` sur le diff de la branche : `revue-spec` (conformité à la spec),
  `revue-securite` (sécurité, données personnelles), `revue-a11y-rtl` (accessibilité, bilingue, RTL).
- Si le diff touche `web/` : lancer aussi `verification-maquette` (conformité à la maquette des vues modifiées,
  landing page et backoffice), en lui passant la liste des fichiers `web/` modifiés (il récupère seul la maquette
  citée dans `CLAUDE.md`, sauf autre lien donné dans la session). Ses écarts ne sont **pas** corrigés d'office : présenter le
  rapport, poser ses questions, et n'implémenter que les lots validés par l'utilisateur.
- Corriger les points bloquants des trois revues, relancer, puis ouvrir la PR (`gh pr create`).
