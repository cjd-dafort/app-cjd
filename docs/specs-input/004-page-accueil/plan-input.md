## Contexte technique propre à la spec
- Endpoints : `GET /api/public/accroche?lang=`, `GET|PUT /api/admin/accroche`, `POST /api/admin/accroche/publier`, `GET /api/admin/accroche/apercu`.
- L'aperçu passe par le site SSR avec un jeton d'aperçu signé de courte durée (`?apercu=<jeton>`).
- Mise en valeur : le site découpe le titre autour de la première occurrence exacte du mot.
