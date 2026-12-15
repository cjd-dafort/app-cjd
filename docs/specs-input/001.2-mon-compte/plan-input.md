## Contexte technique propre à la spec

- Endpoints : `GET|PATCH /api/auth/moi`, `GET /api/auth/moi/sessions`, `DELETE /api/auth/moi/sessions/{id}`, `DELETE /api/auth/moi/sessions?autres=true`.
- Écran Angular : `/admin/compte`.

## Rappels pour /speckit-plan

- Spec parente : relire `specs/001-auth-utilisateurs/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/` (une partie a pu être livrée avec la spec parente).
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place dans le module parent.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px livrés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
