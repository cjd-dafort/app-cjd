### SPEC 015.3 — Vues détaillées des rapports

**Spec parente** SPEC 015 (US1, FR-001) · **Branche** `015.3-vues-rapports` · **Priorité** P2 · **Dépend de** 015, 011.2

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Synthèse (12 mois, transparence, exports) | `BO-Mobile-Rapports` | `BO-PC-Rapports` |
| Catégories, Subventions, Soldes par compte | sections de `BO-Mobile-Rapports` | onglets de `BO-PC-Rapports-Categories` |

### User Scenarios & Testing

**US1 — Expliquer un total à l’assemblée générale (P2, trésorier)** *Test indépendant* : pour 2025-2026, la somme des catégories de recettes et celle des dépenses sont égales aux totaux de l’en-tête.

1. **Quand** j’ouvre « Catégories », **alors** je vois chaque recette et dépense avec son montant et sa part du total ; je peux filtrer par type.
2. **Quand** j’ouvre « Subventions », **alors** je vois reçu, dépensé et reste par bailleur, et j’accède au détail (SPEC 015.1).
3. **Quand** j’ouvre « Soldes par compte », **alors** je vois le solde de début, les entrées, les sorties et le solde de fin de chaque compte.

### Requirements

- **FR-001** : Les parts DOIVENT être calculées séparément pour les recettes et pour les dépenses.
- **FR-002** : Le bilan de l’AG DOIT être accessible depuis toutes les vues, une seule fois par écran.
