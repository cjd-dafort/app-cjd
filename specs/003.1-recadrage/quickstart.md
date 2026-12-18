# Quickstart: valider 003.1 — Recadrer une photo

## Prérequis

- Démo locale lancée (`/demo-local`) : API 8080, site 4200, backoffice 4300 ; Docker accessible pour les tests
  d'intégration.

## Tests automatisés

```bash
cd api && ./mvnw verify          # MediaCropTests, MediaFeaturedCropTests, MediaFormatUpgradeTests, ActionsTests…
cd web && npm run build && npm test
cd web && npx playwright test e2e/media-crop.spec.ts   # projets mobile (390) et desktop (1440)
```

## Parcours manuel

1. **Accueil 16:9 (US1)** — Backoffice › Page d'accueil › « Recadrer » : le cadre est en 16:9, l'indication dit
   « Bannière d'accueil · 16:9 ». Zoomer à 200 %, déplacer, « Appliquer le recadrage ». Ouvrir `/fr` et `/ar` : la
   photo d'accroche est en 16:9 avec le nouveau cadrage. Rouvrir « Recadrer » : zoom et position restitués.
2. **Sans glisser (US2)** — au clavier seul : Tab jusqu'aux boutons de direction, « Centrer », « Réinitialiser »,
   curseur de zoom ; appliquer.
3. **Action (US3)** — Actions › une action mise en avant › « Recadrer » : onglets « Carte · 3:2 » et « Mise en avant ·
   16:9 », chacun son cadrage ; appliquer. Sur `/fr`, l'action mise en avant (desktop) montre le cadrage 16:9, les
   autres cartes le 3:2. Sur une action non mise en avant, seul « Carte · 3:2 » est proposé.
4. **Image trop petite** — envoyer une photo de 800 px de large : le message « Image trop petite, elle peut paraître
   floue » s'affiche ; l'enregistrement reste possible.
5. **Reprise** — au premier démarrage après la mise à jour, le journal de l'API indique les médias mis au nouveau format
   (accueil 16:9, grand format des actions) ; un second démarrage n'en traite aucun.
