# Quickstart — validation de la SPEC 013.2

**Prérequis** : `docker compose -f infra/compose.dev.yml up -d` ; données de démo : `CJD_DEMO_MODE=true ./mvnw spring-boot:run`
(api), `npm run start:admin` (web, port 4300). Comptes : un administrateur, un trésorier, un éditeur.

## Automatisé
- API : `cd api && ./mvnw verify` (série, 401/403, `download=1`, en-têtes)
- Front : `cd web && npm run build && npm test` ; E2E Playwright mobile (390 px) ET desktop (1440 px)

## À la main (téléphone 390 px puis ordinateur 1440 px)
1. **US1** : ouvrir une dépense « À valider » portant une photo → toucher la vignette : plein écran sombre ; zoomer,
   pivoter, télécharger ; Fermer → même écran, même état, focus sur la vignette. Idem avec un PDF (lecture par page).
2. **US1-5** : sur ordinateur, l'opération liée s'affiche à côté du fichier ; au téléphone, fichier seul.
3. **US2** : corriger une dépense en remplaçant son justificatif → la visionneuse affiche « 1 sur 2 » ; suivant /
   précédent bloqués aux extrémités ; une opération à un seul fichier n'affiche aucune navigation.
4. **US3** : sans session → 401 ; éditeur → 403 ; trésorier et administrateur → 200 ; session expirée en cours de
   visionneuse → message de reconnexion.
5. Panneau « À valider » (ordinateur) : « Pièce » ouvre la visionneuse. En RTL : flèches et barre d'outils inversées.
6. Contrôles : aucun défilement horizontal de 360 à 1920 px ; Lighthouse mobile 4G lente et desktop (accessibilité ≥ 95).
