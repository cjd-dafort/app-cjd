## Contexte technique propre à la vue

- `POST /api/auth/lien` (`but=reinitialisation`), `PUT /api/auth/moi/mot-de-passe` ; routes `/admin/mot-de-passe-oublie`, `/admin/nouveau-mot-de-passe`.

## Rappels pour /speckit-plan

- Livrée avec le lot `031-vues-connexion-reglages` (une branche et une PR pour le lot). Vue déjà livrée dans une version antérieure : c'est une **mise à jour** ; partir du code existant et de `specs/001.1-mot-de-passe-oublie/`.
- Spec parente : relire `specs/001-auth-utilisateurs/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/`.
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px vérifiés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
