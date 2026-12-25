# Quickstart: vérifier la SPEC 029

## Prérequis

Services de dev, API, site (4200) et backoffice (4300) lancés comme dans `web/README.md`. Pour les parcours, utiliser une base
neuve distincte de la base de développement (`SPRING_DATASOURCE_URL` de l'API et `E2E_PSQL` des tests vers la même base). Le site
doit être la version construite, rendue par le serveur : c'est là que le défaut du menu apparaît.

## Contrôles automatiques

```bash
cd web
npm run build && npm test
npx playwright test dues-scale action-history --project=mobile --project=desktop
npx playwright test site --project=site-mobile --project=site-desktop
npx playwright test widths --project=widths
npm run lighthouse                                  # SC-004
```

Attendu : tout passe. Pour s'assurer qu'un contrôle protège bien, remettre l'ancien code de l'écran : le parcours ralenti
correspondant doit échouer (FR-012).

## Contrôles à la main

Dans les outils du navigateur, choisir un réseau « 3G lente ».

1. **US1** : ouvrir le barème et taper tout de suite. Attendu : « Chargement du barème… », rien ne s'écrit ; une fois les montants
   affichés, la saisie reste.
2. **US1** : enregistrer, puis taper avant la réponse. Attendu : rien ne s'écrit, la position au clavier est gardée.
3. **US2** : à 390 px, ouvrir `/fr` puis `/ar` et appuyer une fois sur le menu dès qu'il est visible. Attendu : il s'ouvre et reste
   ouvert ; un second appui le ferme.
4. **US2** : même contrôle sur un iPhone, avec puis sans VoiceOver. Attendu : l'état ouvert ou fermé est annoncé.
5. **US3** : à 1440 px, recharger une action et cliquer aussitôt sur « Historique ». Attendu : l'historique s'ouvre, sans
   confirmation.
6. **US3** : modifier l'action chargée, puis cliquer sur « Historique ». Attendu : « Quitter sans enregistrer ? » s'affiche.
