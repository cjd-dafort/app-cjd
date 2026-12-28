## Contexte technique propre au lot

- Contexte technique de chaque vue : `plan-input.md` de son dossier (tableau du `spec-input.md`).
- Specs parentes à relire (plan, data-model, contracts) et à **étendre**, sans dupliquer leur code :
- `specs/001-auth-utilisateurs/`
- `specs/002-parametres-site/`

## Rappels pour /speckit-plan

- Commencer par comparer le code existant de chaque vue à sa planche : une partie est déjà livrée.
- Langue du code en anglais (ADR-0008) : traduire les chemins et noms français selon `docs/glossary.md`.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire).
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
