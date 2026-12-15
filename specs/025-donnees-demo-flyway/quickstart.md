# Quickstart — vérifier la SPEC 025

Prérequis : `docker compose -f infra/compose.dev.yml up -d`, base vide (`down -v` au besoin), `api/data/media` vide.

1. **US1 — démarrage rempli** : `cd api && CJD_DEMO_MODE=true CJD_MEDIA_SERVE=true ./mvnw spring-boot:run`.
   Attendu : journal `Démonstration : N lot(s) appliqué(s)` ; `/fr` et `/ar` (site, `npm run start:site`) montrent la
   maquette ; aucun script lancé.
2. **US1-2 — pas de doublon** : arrêter, relancer la même commande. Attendu : `Démonstration : à jour` ; mêmes
   nombres (cf. `data-model.md`).
3. **US1-3 — modifications conservées** : modifier un titre d'action dans le backoffice (connexion `create-admin` +
   Mailpit), redémarrer. Attendu : titre modifié conservé.
4. **US2 — production** : `SPRING_PROFILES_ACTIVE=prod CJD_DEMO_MODE=true ./mvnw spring-boot:run`. Attendu : arrêt
   avec le message de FR-005. Sans `CJD_DEMO_MODE` : aucune table `flyway_demo_history`.
5. **US3 — photos** : `ls api/data/media` : chaque photo de démonstration a toutes les variantes de la SPEC 003.
6. **Tests** : `cd api && ./mvnw verify` (tests `DemoModeTests`, `DemoModeGuardTests`, `DemoDataTests`).
7. **Remise à zéro** : `contracts/demo-mode.md`.
