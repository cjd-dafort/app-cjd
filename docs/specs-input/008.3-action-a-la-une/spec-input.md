### SPEC 008.3 — Action à la une en grand format

**Spec parente** SPEC 008 (US4) et SPEC 006 (US2) · **Branche** `008.3-action-a-la-une` · **Priorité** P2 · **Dépend de** 006, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section « Nos actions » (FR) | `Main` (#actions) | `Desktop` (#actions) |
| Section « Nos actions » (AR) | `Mobile-AR` (#actions) | `Desktop-AR` (#actions) |

#### User Scenarios & Testing

**US1 — Repérer l'action la plus importante de l'année (P2, visiteur)** *Test indépendant* : mettre une action à la une dans le backoffice ; elle ouvre l'onglet de son année en grand format, en FR et en AR.

1. **Quand** j'ouvre une année scolaire, **alors** l'action à la une est en tête : sur ordinateur, la photo 16:9 et le texte sont côte à côte ; sur téléphone, la photo est au-dessus du texte.
2. **Quand** je passe en arabe, **alors** la photo et le texte échangent leur place.
3. **Étant donné** une année sans action à la une, **alors** toutes ses actions s'affichent en cartes de même taille.

#### Requirements

- **FR-001** : La mise en avant DOIT suivre l'ordre de lecture : elle reste la première dans le code de la page.
- **FR-002** : La photo DOIT utiliser le cadrage choisi dans le backoffice (SPEC 003.1).
