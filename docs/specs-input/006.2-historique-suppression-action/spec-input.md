### SPEC 006.2 — Historique et suppression d'une action

**Spec parente** SPEC 006 · **Branche** `006.2-historique-suppression-action` · **Priorité** P2 · **Dépend de** 006, 011

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Historique des versions | `BO-Mobile-Action-Historique` | `BO-PC-Action-Historique` |
| Confirmation de suppression | feuille dans `BO-Mobile-Action` | dialogue dans `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Revenir à une version précédente (P2)**

1. **Quand** j'ouvre « Historique », **alors** je vois les versions (date, auteur, ce qui a changé), la version en ligne et la version de travail.
2. **Quand** je touche « Restaurer » sur une ancienne version, **alors** elle est recopiée dans la version de travail ; rien n'est publié avant « Publier ».

**US2 — Supprimer une action (P2, administrateur)**

1. **Quand** je touche « Supprimer l'action », **alors** une confirmation rappelle que l'action disparaît du site en FR et en AR et propose plutôt de la repasser en brouillon.
2. **Quand** je confirme, **alors** l'action est supprimée et la suppression est inscrite au journal ; les photos restent dans les médias.

### Requirements

- **FR-001** : Chaque publication et chaque enregistrement DOIVENT créer une version consultable.
- **FR-002** : Seul un administrateur DOIT pouvoir supprimer une action.
