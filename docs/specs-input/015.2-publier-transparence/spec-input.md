### SPEC 015.2 — Publier la transparence

**Spec parente** SPEC 015 (US3, FR-005) · **Branche** `015.2-publier-transparence` · **Priorité** P2 · **Dépend de** 015, 008.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Publier ou republier le bilan | `BO-Mobile-Transparence` | `BO-PC-Transparence` |

### User Scenarios & Testing

**US1 — Publier un instantané vérifié (P2, administrateur)**

1. **Quand** j'ouvre « Publier la transparence », **alors** je vois l'exercice, la version en ligne, et ce qui sera publié : ressources, dépenses, part pour les élèves, phrase de résultat.
2. **Quand** je coche les bailleurs et donateurs cités, **alors** seuls ceux qui ont donné leur accord peuvent l'être.
3. **Quand** je confirme, **alors** l'instantané figé remplace le précédent sur le site FR et AR, et la publication est inscrite au journal.

### Requirements

- **FR-001** : Aucun montant individuel de don NE DOIT être publié.
