### SPEC 007.2 — Ajouter ou modifier un partenaire

**Spec parente** SPEC 007 (US2, US3) · **Branche** `007.2-partenaire` · **Priorité** P1 · **Dépend de** 007, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire partenaire | `BO-Mobile-Bureau-Partenaire` | `BO-PC-Bureau-Partenaire` |
| Textes « Devenir partenaire » | onglet Partenaires de `BO-Mobile-Bureau` (feuille d'édition FR / AR) | `BO-PC-Bureau` |

### User Scenarios & Testing

**US1 — Gérer un logo partenaire (P1)**

1. **Quand** j'enregistre nom, logo et lien facultatif, **alors** le logo apparaît dans « Ils nous accompagnent ».
2. **Quand** je désactive « Visible sur le site », **alors** le logo disparaît du site mais reste dans le backoffice.
3. **Étant donné** un partenaire lié à une subvention (SPEC 015), **alors** une note le signale et le nom reste dans les rapports.

**US2 — Modifier un texte « Devenir partenaire » sur mobile (P2, administrateur)**

1. **Quand** je touche un des quatre publics, **alors** une feuille montre titre et texte en FR et en AR, modifiables.

### Requirements

- **FR-001** : La suppression d'un partenaire DOIT être réservée aux administrateurs et proposer d'abord le masquage.
