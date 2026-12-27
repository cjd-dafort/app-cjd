### SPEC 014.5 — Vue « Cotisations »

**Spec parente** SPEC 014 (US3) · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 014, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cotisations | BO-PC-Cotisations |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Exercice 2026-2027 » ou « Exercice 2025-2026 » ; « Barème », « Relancer les retards », « Encaisser » (principal).
- Repères : « Encaissé sur l'attendu à ce jour », « À jour », « En retard ou partiel » (avec le montant dû), « Exemptés ».
- Onglets « Tous », « En retard ou partiel », « À jour », « Exemptés ». Filtres « Catégorie » et « Mois dû » (« Septembre dû », « Octobre dû »). Recherche « Nom du membre ».
- Colonnes : « Membre », « Catégorie » (masquée quand la fiche est ouverte), 12 mois de septembre à août, « Dû (MRU) », « Statut ». Les montants dus les plus élevés en premier.
- Légende : « ✓ payé », « ½ partiel », « ! dû », « – exempté » ; un mois à venir est marqué d'un point. Rappel « Barème : [500] MRU par mois, à confirmer. »
- Sélection : « Encaisser », « Relancer ».

**Téléphone** : exercice et nombre de membres ; « Barème » ; « Encaissé sur l'attendu à ce jour » avec sa barre ; nombres « À jour », « En retard », « Exemptés » ; filtres et recherche ; par membre : état et détail (« Doit sept. et oct. · 1 000 MRU », « Payé jusqu'à déc. »), « Relancer » sur un retard ; « Encaisser une cotisation ».

#### User Scenarios & Testing

*Test indépendant* : filtrer les retards ; leur somme est le montant dû affiché en tête.

1. **Quand** je clique sur un membre, **alors** sa fiche s'ouvre (SPEC 014.4).
2. **Quand** je clique « Relancer les retards », **alors** la SPEC 014.3 s'ouvre ; « Encaisser » ouvre la SPEC 014.6.
3. **Étant donné** une sélection sans retard, **alors** « Aucun membre en retard dans la sélection » s'affiche.

#### Requirements

- **FR-001** : L'état d'un mois DOIT avoir un signe et un texte (*septembre : payé*), jamais la couleur seule.
- **FR-002** : L'attendu DOIT s'arrêter au mois en cours.
