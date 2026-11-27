# Quickstart — validation SPEC 010

Prérequis : `docker compose -f infra/compose.dev.yml up -d` ; `cd api && ./mvnw spring-boot:run` ; `cd web && npm run start:admin` (4300) et `npm run start:site` (4200) ; un compte EDITOR (SPEC 001).

| # | Scénario | Attendu | Test automatisé |
|---|---|---|---|
| 1 | US1 : créer « Les cours de vacances ont démarré » (FR+AR, image), Publier | En tête de la section Actualités de `/fr` et `/ar` ; page `/fr/actualites/les-cours-de-vacances-ont-demarre` | `NewsPublicationIT`, E2E `news.spec.ts` (mobile + desktop) |
| 2 | US1.2 : texte `**gras** _ital_ - liste [lien](https://x.org) <script>` | Mise en forme rendue, `<script>` affiché en texte | `NewsMarkdownTest` |
| 3 | US2 : Programmer à now + 2 min | Statut « Publié » ≤ 60 s après l'heure | `NewsPublisherIT` (horloge fixe) |
| 4 | Date passée | 422 « doit être dans le futur » | `NewsScheduleValidationIT` |
| 5 | US3 : Aperçu de partage | Carte image + titre + résumé = balises OG | `SharePreviewIT`, Vitest composant |
| 6 | US3.2 : `curl -s localhost:4200/fr/actualites/<slug> \| grep og:` | `og:title`, `og:description`, `og:image` 1200×630 absolu | E2E SSR |
| 7 | Aucune publiée | Section absente de l'accueil | E2E |
| 8 | Dépublier puis ouvrir la page | 404 bilingue | `PublicNewsControllerIT` |
| 9 | Slug après publication, titre FR modifié | Slug inchangé | `SlugsTest` |
| 10 | AR vide, publiée | Absente de `/ar`, signalée (`missingArabic`) | `NewsPublicationIT` |
| 11 | Modifier une actualité publiée sans republier | Site inchangé, statut « Modifiée » ; après « Publier », site à jour ; journal : 2 entrées | `NewsDraftTests`, `NewsAuditLogTests` |
| 12 | SC-001 : chronométrer la publication complète au téléphone (390 px) | < 5 min | manuel |

Fin : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright mobile ET desktop.
