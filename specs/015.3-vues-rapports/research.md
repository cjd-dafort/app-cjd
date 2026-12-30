# Research — SPEC 015.3

## R-01 — Lecture des trois listes

**Décision** : pas de nouvelle route de lecture. Les catégories et les soldes viennent de
`GET /api/admin/reports/annual?year=`, les subventions de `GET /api/admin/grants?status=ALL` ; tri, filtres et pages
par `localListSource`.
**Raison** : la SPEC 015 sert déjà ces données, en entier ; l'entrée demande d'étendre sans dupliquer. Même choix que le
registre et les cotisations (quelques dizaines de lignes).
**Écarté** : les trois routes `…/categories`, `…/subventions`, `…/soldes` du plan-input, qui répéteraient `annual` et
`grants` ; le tri par l'API de la SPEC 011.2 (FR-003) vise les listes paginées par l'API.

## R-02 — Exports

**Décision** : `POST /api/admin/reports/{categories|grants|accounts}/export.{xlsx|pdf}?year=` avec `{ "ids": [...] }`
(lignes et ordre de l'écran), écrits par `ListWorkbook` et `ListPdf`, journalisés `report.exported`.
**Raison** : motif des autres listes ; les chiffres sont recalculés par l'API, l'écran n'envoie que des clés.
**Écarté** : fichier produit par le navigateur (non journalisé).

## R-03 — Clés des lignes

Catégorie : `INCOME:<libellé>` ou `EXPENSE:<libellé>` (les catégories homonymes d'un même type sont déjà réunies ou
distinguées par le bilan) ; compte : son nom (unique dans la caisse) ; subvention : son identifiant.

## R-04 — « Soldée »

Calculé à l’affichage et à l’export : subvention « En cours » avec reçu > 0 et reste nul. Aucun statut enregistré ne
change.
