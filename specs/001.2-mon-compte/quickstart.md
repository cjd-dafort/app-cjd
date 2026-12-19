# Quickstart — validation de Mon compte (001.2)

Prérequis : `docker compose -f infra/compose.dev.yml up -d`.

1. API : `cd api && ./mvnw verify` (tests des routes, isolation, 401, CSRF, journal).
2. Front : `cd web && npm run build && npm test`.
3. Lancer : `CJD_DEMO_MODE=true ./mvnw spring-boot:run` puis `npm run start:admin` (4300) ; ouvrir `/account` en tant qu'éditeur puis trésorier.
4. Parcours à vérifier à la main et en Playwright, en 390 px ET 1440 px, FR ET AR :
   - identité affichée (nom, e-mail, rôle en lecture seule), session courante marquée ;
   - changer le nom : l'avatar et les menus l'affichent ; nom vide ou > 100 caractères refusé ;
   - mot de passe < 10 caractères refusé ; >= 10 : enregistré, autres sessions (second navigateur) fermées, la courante reste ;
   - fermer une session, puis « Fermer les autres » : l'autre appareil est renvoyé à la connexion à sa requête suivante ;
   - « Se déconnecter » : retour à `/login`.
5. Qualité : axe-core, Lighthouse mobile 4G lente et desktop (accessibilité >= 95), aucun défilement horizontal 360-1920 px.
6. Garde-fous : `node --test '.claude/hooks/tests/*.test.mjs'`.

Contrat : [contracts/account-api.yaml](contracts/account-api.yaml) ; modèle : [data-model.md](data-model.md).
