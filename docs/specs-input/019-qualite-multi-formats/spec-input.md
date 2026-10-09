### SPEC 019 — Qualité multi-formats (E2E, défilement horizontal, Lighthouse)

**Branche** `019-qualite-multi-formats` · **Priorité** P1 · **Dépend de** 004, 016 · **Origine** : spec fonctionnelle v1.2, NFR-01, NFR-03, NFR-07, constitution IX et II. À livrer avant 017 : filet de sécurité.

**Aucun nouvel écran** : spec d'outillage et de non-régression.

#### User Scenarios & Testing

**US1 — Tout parcours P1 passe dans les deux formats (P1)**
1. **Étant donné** la pile de développement lancée, **quand** je lance `npm run e2e`, **alors** chaque parcours P1 s'exécute en mobile (390×844, tactile) et en desktop (**1440×900**).
2. Les parcours de `navigation.spec.ts` (T032 de la spec 016, jamais exécuté) passent réellement ; les cas manquants (« Aller au contenu », pastille « N à compléter », bascule descendante, 1440 px) sont ajoutés.

**US2 — Aucun défilement horizontal de 360 à 1920 px (P1)**
1. **Quand** chaque écran livré est ouvert à 360, 390, 768, 1024, 1440 et 1920 px, **alors** `document.documentElement.scrollWidth <= window.innerWidth`.

**US3 — Le site public est testé (P1)**
1. Un parcours Playwright ouvre `/fr` et `/ar` en mobile et desktop : accroche, photo et boutons visibles, `dir` correct, axe sans violation.

**US4 — Lighthouse deux profils (P1)**
1. **Quand** la CI s'exécute, **alors** Lighthouse mesure la page d'accueil en « mobile 4G lente » et « desktop » : LCP < 2,5 s, poids < 1 Mo, accessibilité ≥ 95 (site et écrans du backoffice).

#### Requirements
- **FR-001** : la configuration Playwright DOIT définir les projets mobile (390), desktop (1440) et un projet de balayage de largeurs (360–1920).
- **FR-002** : une configuration Lighthouse CI versionnée DOIT exister, avec seuils NFR-01 à NFR-03.
- **SC-001** : 100 % des parcours P1 verts dans les deux formats ; mesures Lighthouse conservées en artefact de CI.
