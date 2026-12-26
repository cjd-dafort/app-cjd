### SPEC 010.2 — Modifier une actualité avec aperçu en direct

**Spec parente** SPEC 010 (US1, US2) · **Branche** `010.2-editer-actualite-pc` · **Priorité** P2 · **Dépend de** 010, 003.1, 011.3

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d’une actualité (textes FR / AR, statut, date, photo, aperçu) | `BO-Mobile-Actualite` | `BO-PC-Actualite` |
| Liste et fiche d’une actualité | `BO-Mobile-Actualites` | `BO-PC-Actualites` |

### User Scenarios & Testing

**US1 — Rédiger une actualité (P1 de la spec, éditeur)** *Test indépendant* : créer une actualité avec titre, résumé, texte et photo, la programmer ; elle apparaît dans l’onglet « Programmées ».

1. **Quand** j’ouvre une actualité depuis la liste, **alors** l’éditeur affiche cette actualité et l’aperçu de sa carte.
2. **Quand** je choisis « Programmé », **alors** une date et une heure sont demandées et le bouton devient « Programmer ».
3. **Étant donné** un titre, un résumé, un texte ou une photo manquants en français, **alors** la publication est bloquée et la raison est affichée.
4. **Quand** je clique « Aperçu », **alors** je vois la page complète de l’actualité telle qu’elle sera sur le site.

### Edge Cases

- Un brouillon peut être enregistré avec le titre seul.

### Requirements

- **FR-001** : La photo est facultative pour un brouillon et DOIT être présente pour publier ou programmer `[NEEDS CLARIFICATION: SPEC-010/FR-001 la disait facultative]`.
- **FR-002** : La fiche DOIT proposer « Partager » et « Dépublier » pour une actualité publiée.
