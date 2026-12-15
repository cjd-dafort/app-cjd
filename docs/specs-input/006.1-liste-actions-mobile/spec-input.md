### SPEC 006.1 — Liste des actions sur mobile

**Spec parente** SPEC 006 · **Branche** `006.1-liste-actions-mobile` · **Priorité** P1 · **Dépend de** 006

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste des actions par année scolaire | `BO-Mobile-Actions` (onglet Actions) | colonne de gauche de `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Retrouver une action au téléphone (P1)**

1. **Quand** je touche l'onglet « Actions », **alors** je vois les actions de l'année scolaire en cours, avec statut (Brouillon / Publié) et la mention « AR incomplet » si une traduction manque.
2. **Quand** je change d'année, **alors** la liste suit.
3. **Quand** je touche une action ou « Nouvelle », **alors** j'ouvre l'éditeur (`BO-Mobile-Action`).

### Requirements

- **FR-001** : La liste DOIT montrer la photo, le titre, le statut et l'alerte de traduction de chaque action.
