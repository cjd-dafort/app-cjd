# Contrat : composants `ui` (SPEC 008.1)

## `ui-money` (nouveau)

| Entrée | Type | Défaut | Rôle |
|---|---|---|---|
| `value` | `number`, requis | — | montant entier, groupé par `formatMru`, sans signe |
| `unit` | `string` | `''` | devise déjà traduite ; vide : nombre seul |

- Le nombre est isolé de gauche à droite ; la devise est un élément séparé, hors de cette isolation.
- Nombre et devise restent sur une même ligne, séparés par une espace insécable.
- Page française : « 588 000 MRU ». Page arabe : la devise est à gauche du nombre.
- Purement présentationnel : ni traduction ni service.

## `ui-stacked-bar` (étendu)

| Entrée ajoutée | Défaut | Rôle |
|---|---|---|
| `labelSeparator` | `' : '` | entre le titre et les parts du résumé |
| `partSeparator` | `', '` | entre deux parts du résumé |

Les montants passent par `ui-money` ; chaque pourcentage, « < 1 % » compris, est isolé de gauche à droite.

## `ui-share-bars` (étendu)

Mêmes règles pour les montants et les pourcentages. Aucune entrée ajoutée.

## Compatibilité

Le backoffice n'utilise aucune des nouvelles entrées. Ses textes, son aspect et ses tests existants ne changent pas.
