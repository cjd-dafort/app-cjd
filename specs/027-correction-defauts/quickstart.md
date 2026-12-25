# Quickstart: vérifier la SPEC 027

## Prérequis

Services de dev, API, site (4200) et backoffice (4300) lancés comme dans `web/README.md`. Pour les parcours, utiliser une base
neuve distincte de la base de développement (`SPRING_DATASOURCE_URL` de l'API et `E2E_PSQL` des tests vers la même base).

## Contrôles automatiques

```bash
cd web
npm run build && npm test
npx playwright test site action-history messages news dashboard sidebar --project=mobile --project=desktop \
  --project=site-mobile --project=site-desktop
npx playwright test dashboard sidebar --project=mobile --project=desktop --repeat-each=3   # SC-005
```

## Contrôles à la main

1. **US1** : bloquer JavaScript, ouvrir `/fr` et `/ar` à 390 et 1440 px. Attendu : aucun code en haut de page, liens visibles,
   titre non recouvert, pas de bouton de menu au téléphone.
2. **US2** : modifier une action sans enregistrer, ouvrir l'historique, appuyer sur Entrée. Attendu : la saisie est toujours là.
3. **US3** : dans l'historique d'une action de plus d'une page, activer « Voir les versions précédentes » au clavier. Attendu : la
   première version ajoutée est encadrée.
4. **US1** : navigateur en français, sur `/ar`, cliquer sur un lien du menu. Attendu : la page reste en arabe et ne recharge pas.
5. **US4** : réduire le menu ; le lecteur d'écran lit le nom, « mon compte », puis les initiales.
