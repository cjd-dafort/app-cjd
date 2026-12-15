### SPEC 013.3 — Contrôle de caisse et clôture du mois

**Spec parente** SPEC 013 (US6, FR-009) · **Branche** `013.3-controle-cloture` · **Priorité** P2 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Contrôle des espèces puis clôture du mois | `BO-Mobile-Cloture` | `BO-PC-Cloture` |

### User Scenarios & Testing

**US1 — Compter les espèces (P2, trésorier)**

1. **Quand** je saisis le montant compté, **alors** l'écart avec le solde théorique s'affiche en direct.
2. **Étant donné** un écart non nul, **quand** j'enregistre, **alors** une opération « Écart de caisse » à valider par un autre administrateur est créée.

**US2 — Clôturer le mois (P2, administrateur)**

1. **Quand** j'ouvre la clôture, **alors** je vois les vérifications (opérations à valider, contrôle des espèces, justificatifs, reçus) et les totaux du mois.
2. **Quand** je confirme, **alors** le mois est clôturé : ses opérations ne peuvent plus être modifiées, seulement annulées par une opération du mois en cours.

### Edge Cases

- Opérations du mois encore « À valider » : la clôture reste possible mais l'avertissement est en tête `[NEEDS CLARIFICATION: bloquer la clôture ?]`.

### Requirements

- **FR-001** : La clôture DOIT être réservée aux administrateurs et inscrite au journal.
