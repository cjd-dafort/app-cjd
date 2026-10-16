# Quickstart — SPEC 008

Prérequis : JDK 25 (`~/.sdkman/candidates/java/25-tem`), Node 22.23.1, `docker compose -f infra/compose.dev.yml up -d`.

```bash
cd api && ./mvnw spring-boot:run            # API sur 8080
cd web && npm run start:site                # site SSR sur 4200
cd web && npm run start:admin               # backoffice sur 4300
```

## Vérifications de bout en bout

| Scénario (spec) | Test |
|---|---|
| US1.1 redirection `/` selon `Accept-Language` | Vitest du serveur + E2E (`site.spec.ts`) |
| US1.2 ordre des sections et ancres | E2E mobile et desktop, FR et AR |
| US1.3 compteurs animés / réduits | Vitest (`count-up`, `reveal`) ; E2E avec `reducedMotion: 'reduce'` |
| US1.4-5 bascule à 1024 px, aucun défilement horizontal 360 à 1920 px | E2E `widths.spec.ts` |
| US2 langue, hreflang, masquage sans traduction AR | Vitest + E2E ; test de contrat `about` |
| US3 don : ancre, copie, annonce, repère si vide | Vitest `support` + E2E |
| US4 onglets d'années, sans JavaScript | E2E avec JavaScript désactivé |
| US5 WhatsApp prérempli FR et AR, masqué si vide | Vitest `contact` |
| US6 aperçu de partage, `sitemap.xml`, `robots.txt`, JSON-LD | Vitest `seo.service` + JUnit `Sitemap*Tests` |
| US7 « Qui sommes-nous » : API, droits, limites, 409, écran | JUnit `About*Tests`, Vitest `about-page`, E2E |
| Panne API : mémoire puis 503 de maintenance | Vitest serveur (intercepteur) |
| FR-007 / SC-004 aucun cookie ni domaine tiers | E2E : `context.cookies()` vide, requêtes limitées à l'origine |
| SC-001 / SC-003 Lighthouse et axe | CI : Lighthouse mobile 4G lente et desktop sur `/fr` et `/ar` ; axe FR et AR |

Commandes finales : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; E2E Playwright.
