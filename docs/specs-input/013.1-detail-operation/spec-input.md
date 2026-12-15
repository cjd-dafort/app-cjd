### SPEC 013.1 — Détail d'une opération et annulation

**Spec parente** SPEC 013 (US5, US8) · **Branche** `013.1-detail-operation` · **Priorité** P1 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Détail d'une opération, avec annulation | `BO-Mobile-Operation-Detail` | `BO-PC-Operation-Detail` |

### User Scenarios & Testing

**US1 — Consulter et corriger une opération (P1)**<br>*Test indépendant* : ouvrir une dépense depuis la caisse, l'annuler avec un motif ; une contre-opération apparaît et l'originale est barrée.

1. **Quand** je touche une opération dans la caisse, **alors** je vois montant, libellé, statut, compte, catégorie, tiers, auteur, numéro, justificatif et historique des changements.
2. **Étant donné** une opération modifiable (SPEC-013/US5.1), **quand** je touche « Modifier », **alors** le formulaire s'ouvre pré-rempli.
3. **Quand** je touche « Annuler l'opération » et saisis un motif, **alors** une opération inverse datée du jour est créée et l'originale reste visible, barrée, avec la mention « Annulée ».

### Requirements

- **FR-001** : Le motif d'annulation DOIT être obligatoire.
- **FR-002** : Le bouton « Modifier » NE DOIT apparaître que si la règle de SPEC-013/US5.1 l'autorise.
