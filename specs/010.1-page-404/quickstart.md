# Quickstart: Page introuvable (404)

Pile de développement lancée (`web/README.md`), puis :

1. Ouvrir `http://localhost:4200/fr/nulle-part` dans le navigateur, onglet réseau : la réponse est un `404`.
2. Ouvrir `/fr/actualites/inconnue` puis `/ar/actualites/inconnue` à 390 px et 1440 px.
3. `cd web && npx playwright test --project=site-mobile --project=site-desktop -g "introuvable"`.
