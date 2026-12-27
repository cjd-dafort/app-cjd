### SPEC 015.3 — Vue « Rapports : catégories, subventions, soldes »

**Spec parente** SPEC 015 (US1, FR-001) · **Branche** `015.3-vues-rapports` · **Priorité** P2 · **Dépend de** 015.4, 011.2

| Téléphone | Ordinateur |
|---|---|
| sections de `BO-Mobile-Rapports` | `BO-PC-Rapports-Categories` (trois onglets) |

#### Contenu de la vue

**Ordinateur** : même en-tête et mêmes repères que la SPEC 015.4, puis une liste par onglet.

| Onglet | Colonnes | Particularités |
|---|---|---|
| « Catégories » | « Catégorie », « Type », « Montant (MRU) », « Part du total » | « Toutes », « Recettes », « Dépenses » ; fiche avec la part et l'exercice |
| « Subventions » | « Financeur », « Projet », « Reçu (MRU) », « Dépensé (MRU) », « Reste (MRU) », « Statut » | bouton « Ajouter » ; filtre « Statut » (« En cours », « Soldée ») ; fiche avec « Ouvrir le détail » et « Rapport (PDF) » |
| « Soldes par compte » | « Compte », « Au 1er sept. 2025 », « Entrées », « Sorties », « Au 31 août 2026 » | rappel « Transferts entre comptes compris » |

**Téléphone** : « Recettes par catégorie » et « Dépenses par catégorie » avec barre, montant et part ; « Subventions » avec « + Ajouter », « Rapport » et « Reçu 150 000 · dépensé 138 200 (92 %) · reste 11 800 ».

#### User Scenarios & Testing

*Test indépendant* : la somme des dépenses par catégorie est égale au total de l'en-tête.

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre.
2. **Quand** je clique « Ouvrir le détail », **alors** la SPEC 015.1 s'ouvre ; « Ajouter » ouvre la SPEC 015.5.

#### Différences

- Les soldes par compte manquent au téléphone : à ajouter.

#### Requirements

- **FR-001** : Les parts DOIVENT être calculées séparément pour les recettes et les dépenses.
