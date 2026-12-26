### SPEC 013.4 — Nouvelle recette et nouveau transfert

**Spec parente** SPEC 013 (US2, US4) · **Branche** `013.4-recette-transfert` · **Priorité** P1 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Nouvelle recette | `BO-Mobile-Operation` (type Recette) | `BO-PC-Recette` |
| Nouveau transfert | `BO-Mobile-Operation` (type Transfert) | `BO-PC-Transfert` |
| Nouvelle dépense | `BO-Mobile-Operation` (type Dépense) | `BO-PC-Operation` |

### User Scenarios & Testing

**US1 — Ouvrir directement le bon formulaire (P1, trésorier)** *Test indépendant* : depuis la caisse, cliquer « Recette » puis « Transfert » ; chaque formulaire s’ouvre sur son type.

1. **Quand** je clique « Dépense », « Recette » ou « Transfert », **alors** le formulaire s’ouvre avec ce type choisi ; je peux encore en changer.
2. **Quand** je saisis un montant, **alors** « Effet sur le compte » montre le solde avant, l’opération et le solde après, pour les deux comptes en cas de transfert.
3. **Quand** je clique « Enregistrer et saisir une autre », **alors** le formulaire se vide en gardant le même type.

**US2 — Respecter le choix du donateur (P1)**

1. **Quand** la recette est un don, **alors** je choisis « Don anonyme » ou « Nom cité dans le bilan public » ; les deux ne peuvent pas être actifs ensemble.

### Edge Cases

- Comptes de départ et d’arrivée identiques, ou solde qui deviendrait négatif : l’enregistrement est bloqué avec la raison `[NEEDS CLARIFICATION: SPEC-013/US1.2 autorisait un solde négatif après confirmation]`.

### Requirements

- **FR-001** : « Nom cité » DOIT être désactivé par défaut et ne s’activer qu’avec l’accord du donateur.
- **FR-002** : Le justificatif est obligatoire pour une dépense, conseillé pour une recette ou un transfert.
