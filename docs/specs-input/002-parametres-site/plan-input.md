## Contexte technique propre à la spec
- Endpoints : `GET /api/public/parametres?lang=` (sous-ensemble public), `GET|PUT /api/admin/parametres`.
- Validation Bean Validation ; numéros mauritaniens : 8 chiffres, premier chiffre 2, 3 ou 4.
- Éviction du cache public `parametres` à l'enregistrement.
- Écran : `/admin/parametres`, sections repliables sur mobile, un seul bouton « Enregistrer » collant en bas.
