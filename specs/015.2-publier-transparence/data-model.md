# Modèle de données

Aucune table ni colonne nouvelle. `transparency_report` (SPEC 015) est réutilisée telle quelle.

| Donnée | Nature | Règle |
|---|---|---|
| `status.closed` | calculée | date du jour > 31 août de l'exercice |
| `figuresToken` | calculée, jamais stockée | empreinte SHA-256 de l'instantané, sans la date de publication |
| `draft.hiddenFunders` | existante | bailleurs décochés ; un nouvel exercice repart de « tous cochés » |

Transitions : `DRAFT` ou `PUBLISHED_MODIFIED` → `PUBLISHED` seulement si l'exercice est clôturé, non vide, le français
complet, la version et l'empreinte à jour. `PUBLISHED*` → `DRAFT` par « Dépublier », sans condition de clôture.
