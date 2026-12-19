### SPEC 014.2 — Barème des cotisations

**Spec parente** SPEC 014 (US4, FR-002) · **Branche** `014.2-bareme` · **Priorité** P1 · **Dépend de** 014

> **Couvert par la SPEC 022** (US3, `specs/022-cotisation-mensuelle/spec.md`) : barème par catégorie, réservé aux
> administrateurs, et correction d'une erreur. Ne pas ouvrir de spec séparée. Les montants restent `[À CONFIRMER]`.

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Barème par exercice | `BO-Mobile-Bareme` | `BO-PC-Bareme` |

### User Scenarios & Testing

**US1 — Fixer les montants (P1, administrateur)**

1. **Quand** j'ouvre le barème, **alors** je vois l'exercice, la périodicité et un montant par catégorie.
2. **Quand** j'enregistre un nouveau montant, **alors** il s'applique aux périodes à venir ; les périodes dues ou payées gardent l'ancien.

### Requirements

- **FR-001** : Le barème DOIT être réservé aux administrateurs.
- **FR-002** : Les montants des maquettes (500 MRU par mois) sont des exemples `[NEEDS CLARIFICATION: montants et périodicité, point ouvert n° 21]`.
