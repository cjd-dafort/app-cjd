### SPEC 015.1 — Vue « Fiche d'une subvention »

**Spec parente** SPEC 015 (US2) · **Branche** `037-vues-rapports` · **Priorité** P1 · **Dépend de** 015, 013

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Subvention | BO-PC-Subvention |

#### Contenu de la vue

Même contenu sur les deux écrans :

- « Accordé », « Reçu », « Dépensé », « Reste » ; barre et « Montants en MRU · 92 % du reçu dépensé ».
- « Bailleur », « Objet », « الموضوع », « Période », « Statut ».
- « Recettes reçues · {n} » : libellé, date, montant.
- « Dépenses financées · {n} » avec « Rattacher » : libellé, montant, numéro de justificatif (J-01…).
- « Si les dépenses rattachées dépassent le montant reçu, un avertissement s'affiche ici. »
- « Modifier », « Rapport PDF », « Excel ». Sur ordinateur, « J-01 » ouvre le justificatif en grand ; « Rattacher » ouvre « Rattacher des dépenses » : « Dépenses de la période, sans subvention. », recherche par libellé, cases à cocher, « Retour » et « Rattacher {n} dépenses ».

#### User Scenarios & Testing

*Test indépendant* : rattacher une dépense ; « Dépensé » et « Reste » changent.

1. **Quand** je clique « Modifier », **alors** la vue 015.5 s'ouvre préremplie.
2. **Quand** j'exporte, **alors** le rapport contient les justificatifs numérotés dans l'ordre. Sur ordinateur, les dépenses rattachées reçoivent le numéro suivant, les totaux changent et « {n} dépenses rattachées » est annulable 8 secondes. Sélection trop élevée : « Avec cette sélection, les dépenses dépassent le montant reçu de {montant} MRU. » ; le rattachement reste possible.

#### Non dessiné

- Au téléphone : liste pour choisir les opérations à rattacher ; avertissement de dépassement, annoncé par un texte. Aux deux tailles : rattacher une recette, détacher une dépense.

#### Requirements

- **FR-001** : Une dépense NE DOIT être rattachée qu'à une seule subvention.
