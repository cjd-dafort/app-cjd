# Bilan des vérifications — SPEC 019 (2026-10-10)

## Exécution réelle
- `npx playwright test` : 45 réussis, 7 ignorés (parcours propres à un format, `fixme` de `hero`), 0 échec, 2 min 48.
- `npm run build` et `npm test` : verts (63 + 192 + 95 tests).
- `npm run lighthouse` : seuils tenus aux deux profils (valeurs dans `research.md`).

## Écarts transmis
- **Spec 004** : parcours `hero.spec.ts` (premier test) en `fixme`, cause : `idBase="accroche-photo"` dans `home-page.html` (renommage ADR-0008 incomplet).
- **Spec 017** : les écrans sans colonnes desktop ne débordent pas ; l'écart est de mise en page, vérifié visuellement par `revue-a11y-rtl`, pas par le balayage.
- **Spec 012** : mesure Lighthouse de l'écran de connexion du backoffice et des pages avec photo.
- **Spec 016 (T024)** : `bo-page-header` partiel, hors périmètre ici.

## Revues
(à compléter par `revue-spec` et `revue-a11y-rtl`)
