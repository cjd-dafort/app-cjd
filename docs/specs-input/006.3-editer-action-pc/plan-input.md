## Contexte technique propre à la vue

- `POST /api/admin/actions`, `GET|PUT /api/admin/actions/{id}`, `POST …/publier` ; route `/admin/actions/:id/modifier`.

## Rappels pour /speckit-plan

- Branche propre à la vue : `006.3-editer-action-pc`.
- Spec parente : relire `specs/006-actions/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/`.
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px vérifiés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
