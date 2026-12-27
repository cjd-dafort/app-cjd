# Contrat : `/api/admin/transparency`

Les chemins français de l'entrée suivent les routes en place (ADR-0008). Lecture ADMIN et TREASURER, écriture ADMIN.

| Route | Changement |
|---|---|
| `GET /` | chaque état porte `closed: boolean` |
| `GET /{year}`, `PUT /{year}` | réponse : `status.closed`, `figuresToken: string`, `donationsGrouped: boolean` (un ou deux dons, comptés avec « Autre » ; `computed.donationCount` vaut alors 0) |
| `POST /{year}/publish` | corps `{ "version": 3, "figuresToken": "…" }`, les deux obligatoires |
| `POST /{year}/preview`, `/{year}/unpublish` | inchangés |

Erreurs de `publish`, dans l'ordre des contrôles :

| Statut | Code | Cas |
|---|---|---|
| 401 / 403 | | sans session / non administrateur |
| 409 | existant | version périmée |
| 422 | `YEAR_OPEN` | exercice non clôturé |
| 422 | `EMPTY_YEAR` | aucune opération |
| 422 | `FRENCH_INCOMPLETE` | textes français manquants, nommés dans le message |
| 409 | `FIGURES_CHANGED` | empreinte absente ou différente |

`GET /api/public/transparency` : inchangé.
