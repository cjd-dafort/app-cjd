# Quickstart: valider la SPEC 008.1

## Préparer

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run     # terminal 1
cd web && npm run start:site                            # terminal 2, port 4200
cd web && npm run start:admin                           # terminal 3, port 4300
```

Le bilan de démonstration n'a pas de textes arabes : les saisir dans le backoffice (Rapports, « Synthèse publique ») avant
de le publier en arabe. Les tests E2E créent leurs propres données.

## Vérifier à la main (390 px et 1440 px)

1. Ouvrir une actualité, `/fr/transparence` et la vérification d'une carte ; toucher « عربي », puis revenir : même page.
2. Ouvrir une actualité sans arabe et toucher « عربي » : accueil arabe.
3. Sur `/ar/transparence` : « أوقية » à gauche de chaque nombre, « % » à droite du sien ; imprimer et comparer.
4. Sur `/ar/verifier/<code>` : statut arabe puis français, « أغسطس » dans la date de fin, heure sur 24 h, exercice dans le
   bon ordre (« 2026-2027 »).
5. Comparer `/fr` et le backoffice à `main` : aucun changement.

## Lancer les tests

```bash
cd web && npm run build && npm test
node --test 'scripts/*.test.mjs' && npm run review:ar -- --check
npm run e2e
```

## Scénario → test

| Scénario | Test |
|---|---|
| US1.1, US1.2 | E2E `news`, `transparency`, `cards-verify` : aller-retour FR ↔ AR |
| US1.3 | E2E `cards-verify` : même carte dans l'autre langue |
| US1.4 | E2E `site` (existant, `#actions`) ; E2E `transparency` pour `#transparency`, `news` pour `#news` |
| US1.5 | E2E `news` et `transparency` : pas d'arabe → `/ar`, jamais 404 |
| US1.6 | E2E sans JavaScript dans les trois parcours |
| US2.1, US2.2 | Vitest `news`, page d'actualité ; E2E `news` : liens vers des pages arabes |
| US2.3 | E2E `news` : bouton, message et lien copié en arabe |
| US2.4 | Vitest `ui-money`, `ui-stacked-bar`, `ui-share-bars` ; E2E `transparency` : positions à l'écran |
| US2.5 | E2E `transparency` en rendu d'impression |
| US2.6 | Vitest `transparency-section` : 1, 2, 5, 11 et 100 dons |
| US2.7 | E2E `news` et `transparency` : contenu sans arabe absent de `/ar` |
| Aperçu conservé (cas limite) | E2E `transparency` : changement de langue avec le jeton d’aperçu, arabe complété |
| US3.1 | Vitest `verify-card-page` : cinq statuts, plus « limité » et « indisponible » |
| US3.2, US3.3 | Vitest `verify-card-page` ; E2E `cards-verify` en arabe |
| Exercices dans une phrase (FR-007) | Vitest `isolate-years` ; E2E `transparency` et `cards-verify` : positions à l'écran |
| Aucun français dans le contenu arabe (SC-003) | E2E `news`, `transparency`, `cards-verify` : `expectNoFrench` |
| Fidélité aux planches (FR-004, SC-004) | Captures en 390 et 1440 px à la fin de US2 et US3, puis `verification-maquette` |
| US4.1, US4.2 | `scripts/arabic-review.test.mjs` : contenu, corrections et accord conservés, `--check` |
| US4.3 | Relecture de `docs/runbooks/mise-en-production.md` |
| FR-012 | Tests français et backoffice existants, inchangés |
| FR-013 | axe sur les pages arabes ; E2E `widths` de 360 à 1920 px |

## Lighthouse sur les pages secondaires arabes

À lancer sur la version construite, avec une actualité et un bilan publiés en arabe. La vérification est `noindex` : son
score de référencement est ignoré. Seuils : LCP < 2,5 s et accessibilité ≥ 95 ; sous un seuil, corriger puis mesurer de
nouveau avant la PR.

| Page | Mobile : LCP / accessibilité | Desktop : LCP / accessibilité |
|---|---|---|
| `/ar/actualites/<slug>` | 2,48 s (HTTP/2) / 100 | 0,61 s / 100 |
| `/ar/transparence` | 2,02 s / 98 | 0,53 s / 98 |
| `/ar/verifier/<code>` | 2,01 s / 100 | 0,53 s / 100 |

Mesuré le 2026-12-24 en local : version construite, relais compressé comme Caddy, médiane de 3 passages.

- **Actualité sur mobile : marge très mince.** Passages à 2,48, 2,48 et 2,78 s en HTTP/2, protocole de la production ; 3,23 s en
  HTTP/1.1. La page française donne la même médiane (2,48 s) : la limite vient de la page commune (photo de 74 ko, polices,
  JavaScript), que cette spec ne change pas. À surveiller en recette.
- **Transparence, 98** : un niveau de titre est sauté (`heading-order`), déjà présent avant cette spec.
