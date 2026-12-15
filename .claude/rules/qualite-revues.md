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
- Si le diff touche `web/` : lancer aussi `verification-maquette` (mode A) avec la liste des fichiers `web/` modifiés.
  Cette revue est **consultative** : ses écarts ne sont pas corrigés d'office ; présenter le rapport, poser ses
  questions, n'implémenter que les lots validés par l'utilisateur.
- Corriger les points bloquants de `revue-spec`, `revue-securite` et `revue-a11y-rtl`, relancer, puis ouvrir la PR
  (`gh pr create`).

## Portes humaines (ADR-0010) (hook : porte-humaine)

- **H1** : après `clarify`, s'arrêter. Aucun autre fichier de `specs/NNN-*/` que `spec.md` et `checklists/` n'est
  écrit tant que `spec.md` ne contient pas une ligne `Validé: <date>`.
- **H2** : après `analyze`, s'arrêter. Rien n'est écrit dans `api/`, `web/`, `infra/` sur la branche `NNN-*` tant
  que `plan.md` ne contient pas `Validé: <date>`.
- Le marqueur est écrit par l'humain, jamais par l'assistant (le hook refuse son ajout).
- **H3** : écarts de `verification-maquette` soumis à l'humain (ci-dessus). **H4** : la fusion de la PR reste humaine
  (`ask` sur `gh pr merge`).
- À chaque porte, le skill `usine` déplace la carte Trello dans « À valider » et envoie une alerte sur le téléphone.
- Les specs 001 à 025, livrées avant les portes, n'y sont pas soumises.
