### SPEC 004.1 — Aperçu de la version non publiée

**Spec parente** SPEC 004 (US3, scénario 3) · **Branche** `004.1-apercu-non-publie` · **Priorité** P2 · **Dépend de** 004, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site avec bandeau « Aperçu — non publié » | `Site-Apercu` | `Site-Apercu-Desktop` |

### User Scenarios & Testing

**US1 — Voir avant de publier (P2)**<br>*Test indépendant* : modifier l'accroche sans publier, toucher « Aperçu » ; le site s'affiche avec la version de travail et le bandeau.

1. **Quand** je touche « Aperçu » dans un écran de contenu, **alors** la page d'accueil s'ouvre avec la version de travail et un bandeau orange « Aperçu — non publié ».
2. **Quand** je touche « Retour », **alors** je reviens à l'écran d'édition ; sur ordinateur, « Publier » est aussi proposé dans le bandeau.

### Requirements

- **FR-001** : L'aperçu NE DOIT être visible que par un utilisateur connecté et NE DOIT PAS être indexé (`noindex`).
- **FR-002** : Le bandeau DOIT rester visible pendant le défilement.
