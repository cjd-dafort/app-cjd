## Contexte technique propre à la vue

- `GET /api/admin/cartes?exercice=&statut=`, `POST /api/admin/cartes/generer`, `POST /api/admin/cartes/planche.pdf` ; route `/admin/cartes`.

## Rappels pour /speckit-plan

- Livrée avec le lot `036-vues-membres-cotisations` (une branche et une PR pour le lot).
- Spec parente : relire `specs/021-cartes-membre/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/`.
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px vérifiés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
