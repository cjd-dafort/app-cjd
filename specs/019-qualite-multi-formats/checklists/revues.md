# Bilan des vérifications — SPEC 019 (2026-10-10)

## Exécution réelle
- `npx playwright test` : 45 réussis, 7 ignorés (parcours propres à un format, `fixme` de `hero` à l'époque), 0 échec, 2 min 48 ; depuis, le parcours `hero` est rétabli et vert (6 sur 6).
- `npm run build` et `npm test` : verts (63 + 192 + 95 tests).
- `npm run lighthouse` : seuils tenus aux deux profils (valeurs dans `research.md`).

## Écarts transmis
- **Spec 004** : parcours `hero.spec.ts` (premier test) en `fixme`, cause : `idBase="accroche-photo"` dans `home-page.html` (renommage ADR-0008 incomplet).
- **Spec 017** : les écrans sans colonnes desktop ne débordent pas ; l'écart est de mise en page, vérifié visuellement par `revue-a11y-rtl`, pas par le balayage.
- **Spec 012** : mesure Lighthouse de l'écran de connexion du backoffice et des pages avec photo.
- **Spec 016 (T024)** : `bo-page-header` partiel, hors périmètre ici.

## Revues (2026-10-10, sous-agents `revue-spec` et `revue-a11y-rtl`)

### Corrigé après revue
- Balayage de largeurs : vérifie désormais que l'écran attendu est affiché (URL, titre) avant de mesurer ; `/more` est exclu à ≥ 1024 px (redirigé par la coque) ; `html` et `body` sont mesurés ; délai explicite.
- Site public : contenu arabe ou repère sur `/ar`, aucun arabe sur `/fr` ; zones tactiles ≥ 44 px sur mobile ; l'élément doit tenir dans la fenêtre.
- Navigation : saisie conservée aussi à la bascule 1440 → 1023 ; en-tête documenté (1440 px, `test.skip` par format).
- Lighthouse : profils « mobile 4G lente » et « desktop » déclarés explicitement (formFactor, throttling, émulation d'écran), vérifiés dans les rapports.
- CI : `wait-on` remplacé par `curl --retry` (aucune dépendance).
- Spec : SC-001 (exception 004 actée), SC-003 et FR-005 réconciliés avec ce qui est mesuré.

### Écarts conservés, signalés
- ~~Parcours 004 en `fixme`~~ : résolu (`idBase` renommé en `hero-photo`, assertion corrigée), parcours vert.
- **CI non exécutée** (jobs `e2e` et `lighthouse`) : à valider à la première pull request.
- **Marge LCP mobile étroite** : 2 403 à 2 450 ms pour 2 500 ms, sans photo ni Caddy.
- **1023 px** non ajouté au balayage (la spec fixe six largeurs) ; la bascule est couverte par `navigation.spec.ts`.
- Remarque hors périmètre : l'option `defer` de `playwright.config.ts` n'existe pas dans Playwright (antérieure à cette spec).
