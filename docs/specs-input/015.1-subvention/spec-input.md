### SPEC 015.1 — Créer et suivre une subvention

**Spec parente** SPEC 015 (US2, FR-004) · **Branche** `015.1-subvention` · **Priorité** P1 · **Dépend de** 015, 007

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Nouvelle subvention | `BO-Mobile-Subvention-Form` | `BO-PC-Subvention-Form` |
| Fiche d'une subvention | `BO-Mobile-Subvention` | `BO-PC-Subvention` |

### User Scenarios & Testing

**US1 — Enregistrer une subvention (P1, trésorier)**

1. **Quand** j'enregistre bailleur (partenaire lié ou autre), objet FR/AR, montant accordé, période, statut et convention facultative, **alors** la fiche de la subvention s'ouvre.

**US2 — Rendre compte au bailleur (P1)**

1. **Quand** j'ouvre la fiche, **alors** je vois accordé, reçu, dépensé, reste et le pourcentage dépensé, puis les recettes et les dépenses rattachées avec leurs justificatifs numérotés.
2. **Quand** je touche « Rattacher », **alors** je choisis des opérations de la caisse à lier `[NEEDS CLARIFICATION: écran de sélection à dessiner ?]`.
3. **Quand** j'exporte, **alors** j'obtiens le rapport en PDF et en Excel.

### Requirements

- **FR-001** : Un avertissement DOIT s'afficher quand les dépenses rattachées dépassent le montant reçu (SPEC-015/US2.4).
