## Contexte technique propre à la vue

- Lien `https://wa.me/…?text=…`, `POST /api/admin/membres/{id}/relances` ; route `/admin/cotisations/relancer`.

## Rappels pour /speckit-plan

- Livrée avec le lot `036-vues-membres-cotisations` (une branche et une PR pour le lot). Vue déjà livrée dans une version antérieure : c'est une **mise à jour** ; partir du code existant et de `specs/014.3-relance-whatsapp/`.
- Spec parente : relire `specs/014-membres-cotisations/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/`.
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px vérifiés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
