### SPEC 003.1 — Recadrer une photo

**Spec parente** SPEC 003 (US2) · **Branche** `003.1-recadrage` · **Priorité** P2 · **Dépend de** 003, 004, 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Recadrage d'une photo de page d'accueil (16:9) ou d'actualité (3:2) | `BO-Mobile-Recadrage` | `BO-PC-Recadrage` |
| Recadrage d'une action (carte 3:2 et mise en avant 16:9) | dialogue dans `BO-Mobile-Action` | dialogue dans `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Cadrer l'image comme elle s'affichera (P2)**<br>*Test indépendant* : depuis la page d'accueil, toucher « Recadrer », zoomer, déplacer, appliquer ; le site affiche le nouveau cadrage.

1. **Quand** j'ouvre « Recadrer », **alors** le cadre suit le format de l'emplacement (16:9 pour la bannière d'accueil, 3:2 pour une actualité).
2. **Quand** je zoome (100 à 300 %) ou déplace l'image (glisser ou flèches), **alors** les aperçus se mettent à jour.
3. **Quand** j'applique, **alors** seules les coordonnées sont enregistrées ; l'original est conservé (SPEC-003/FR-004).

### Edge Cases

- Image plus petite que le cadre : zoom minimal imposé, message « Image trop petite, elle peut paraître floue ».
- « Réinitialiser » revient au cadrage centré par défaut.

### Requirements

- **FR-001** : Le recadrage DOIT être accessible depuis chaque emplacement d'image : page d'accueil, actualité, action, portrait du bureau.
- **FR-002** : Les flèches DOIVENT permettre de recadrer sans geste de glisser (accessibilité).
