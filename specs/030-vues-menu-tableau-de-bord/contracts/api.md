# Contrats

## `GET /api/admin/dashboard` (étendu)
Ajouts : `tiles`, `accounts`, nouvelles natures de `todo`. Retraits : `actions`, `recentMessages`, `schoolYear`.
401 sans session.

## `GET /api/admin/search?q=` (nouveau)
`{ "results": [SearchResult, …6 au plus], "total": n }`. `q` : 1 à 100 caractères, sinon 400. 401 sans session ; les
sources interdites au rôle sont absentes.

## `/api/admin/audit-log` (étendu, administrateurs ; 401 et 403 sinon)
- `GET` : paramètres ajoutés `tab` (`ALL`, `FINANCE`, `CONTENT`, `ACCOUNTS`), `sort` (`at`, `actor`, `action`,
  `detail`, `domain`), `direction` (`asc`, `desc`) ; réponse : `tabs`.
- `GET /ids` : identifiants de tout le résultat filtré, dans l'ordre demandé (`sort`, `direction`).
- Tri autre que la date et export : `422` au-delà de 10 000 lignes.
- `POST /export.xlsx`, `POST /export.pdf` : mêmes filtres, `ids` facultatif (sélection) ; CSRF ; export inscrit au
  journal.
- `GET /export.csv`, `GET /filters` : inchangés.
