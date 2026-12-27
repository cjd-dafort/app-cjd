### SPEC 015.4 — Vue « Rapports : synthèse »

**Spec parente** SPEC 015 (US1) · **Branche** `037-vues-rapports` · **Priorité** P2 · **Dépend de** 015

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Rapports | BO-PC-Rapports |

#### Contenu de la vue

**Ordinateur**

- En-tête « Rapports », choix « Exercice 2025-2026 » ou « Exercice 2026-2027 », bouton « Bilan de l'AG (PDF) ».
- Repères : « Recettes », « Dépenses », « Résultat de l'exercice », « Disponible au 31 août 2026 ».
- Onglets « Synthèse », « Catégories », « Subventions », « Soldes par compte ».
- « Recettes et dépenses par mois » : graphique de septembre à août, une phrase d'explication, puis « Les opérations à valider sont exclues des rapports (0 sur cet exercice). »
- « Transparence sur le site » : « Publié », date, « Seuls les donateurs qui l'ont accepté sont cités. », « Voir », « Republier ».
- « Exports » : « Journal (Excel) », « Cotisations (Excel) », « Chaque export est inscrit au journal d'activité. »

**Téléphone** : « Exercice 2025-2026 (clôturé) » ; « Recettes », « Dépenses », « Résultat », « Au 31 août 2026 » ; graphique avec « Touchez une barre pour le montant exact. » ; catégories et subventions (SPEC 015.3) ; transparence avec « Voir sur le site » et « Republier (administrateur) » ; « Bilan de l'AG · PDF », « Journal des opérations · Excel », « Cotisations par membre · Excel ».

#### Messages

« Bilan de l'AG (PDF) prêt », « Journal des opérations (Excel) prêt », « Cotisations par membre (Excel) prêt ».

#### User Scenarios & Testing

*Test indépendant* : changer d'exercice ; les chiffres et les exports changent.

1. **Quand** je survole ou touche une barre, **alors** le mois et les deux montants s'affichent.
2. **Quand** je clique « Republier », **alors** la vue 015.2 s'ouvre avant toute publication.

#### Non dessiné

- Chiffres modifiés depuis la publication ; dépenses encore à valider ; exercice sans opération.

#### Requirements

- **FR-001** : Le graphique DOIT être lisible au clavier et par un lecteur d'écran.
- **FR-002** : Le bilan DOIT contenir les lignes de signature du trésorier et du président.
