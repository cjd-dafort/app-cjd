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
- Avant de déclarer une tâche finie : `./mvnw verify` et/ou `npm run build && npm test` passent, ainsi que les E2E
  **affectés**.
- **Jamais la suite E2E complète en local (hook : garde-e2e)** : elle tourne en CI (SPEC 028). En local, sans
  `--project` (le fichier tourne alors dans tous ses formats, mobile ET desktop), seulement :
  - les `web/e2e/*.spec.ts` modifiés et ceux qui parcourent les écrans, routes ou API modifiés, par exemple
    `npx playwright test e2e/cash.spec.ts` ;
  - pour un composant partagé (`ui`, coque, navigation) : les parcours de la spec en cours et `navigation` ; la CI
    couvre le reste.
- Garde-fous d'écriture de l'assistant : `node --test '.claude/hooks/tests/*.test.mjs'` (lancé en CI).

## Revues avant fusion

- Lancer les sous-agents de `.claude/agents/` sur le diff de la branche : `revue-spec` (conformité à la spec),
  `revue-securite` (sécurité, données personnelles), `revue-a11y-rtl` (accessibilité, bilingue, RTL).
- Si le diff touche `web/` : lancer aussi `verification-maquette` (mode A) avec la liste des fichiers `web/` modifiés.
  Cette revue est **consultative** : ses écarts ne sont pas corrigés d'office ; présenter le rapport, poser ses
  questions, n'implémenter que les lots validés par l'utilisateur.
- Corriger les points bloquants de `revue-spec`, `revue-securite` et `revue-a11y-rtl`, relancer, puis ouvrir la PR
  (`gh pr create`).
- **CI bloquante** : une PR ne se fusionne que si `ci-ok` est vert (E2E complet, API, front, Lighthouse). Après
  l'ouverture, suivre `gh pr checks`, corriger et repousser jusqu'au vert ; une spec n'est finie qu'à ce moment. Pour
  un E2E en échec en CI, ne relancer en local que le fichier concerné.
