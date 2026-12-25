# Quickstart — SPEC 011.1 (validation)

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run     # migration V011_1 appliquée au démarrage
cd web && npm run start:admin                            # http://localhost:4300
```

Un administrateur, un éditeur et un trésorier. E2E : une base neuve, séparée de la base de développement.

## Vérifications automatiques

```bash
cd api && ./mvnw verify
cd web && npm run build && npm test
cd web && npx playwright test e2e/activity.spec.ts       # projets mobile ET desktop
```

## Scénario → test

| Scénario (spec) | Test |
|---|---|
| US1-1 liste, ordre, cinq informations | `AuditLogTests.listsNewestFirstWithActionDetailAndDomain` ; E2E `activity.spec.ts` (US1) |
| US1-2 rôle : personne, ancien et nouveau | `AccountManagementTests.roleChangeRecordsNameAndBothRoles` ; E2E `activity.spec.ts` (US1) |
| US1-3 opération : deux champs changés | `TransactionActivityTests.updatedOperationShowsChangedFieldsOnly` |
| US1-4 donnée sensible sans valeur | `ActivityPrivacyTests` ; `SettingsAuditLogTests` |
| US1-5 par jour (mobile), tableau (desktop) | Vitest `activity-page` ; E2E, deux formats |
| US1-6 accès refusé | `AuditLogSecurityTests` : 401, 403 éditeur et trésorier, quatre routes ; Vitest `navigation` |
| US2-1 30 jours par défaut | Vitest `period`, `activity-page` |
| US2-2 personne, domaine, période, retour page 1 | `AuditLogTests.filtersByAuthorDomainAndPeriod` ; Vitest `activity-filters` ; E2E |
| US2-3 mot sans accents ni majuscules, arabe | `AuditLogSearchTests.ignoresCaseAccentsAndArabicVowels` |
| US2-4 « 8500 » et « 8 500 » | `AuditLogSearchTests.findsAmountWithOrWithoutSpaces`, `findsSeveralNumbers` |
| US2-5 cumul et réinitialisation | `AuditLogSearchTests.combinesAllFilters` ; Vitest `activity-filters` |
| US2-6 aucun résultat | Vitest `activity-page` ; E2E `activity.spec.ts` (US2) |
| US3-1 toutes les pages, mêmes filtres | `AuditLogExportTests.exportsEveryFilteredRow` ; E2E `activity.spec.ts` (US3) |
| US3-2 export inscrit, absent du fichier | `AuditLogExportTests.exportIsLoggedButNotInItsOwnFile`, `searchTextIsNeverLogged` |
| US3-3 export refusé, rien d'inscrit | `AuditLogSecurityTests` |
| US3-4 arabe, accents, formule | `AuditLogExportTests.keepsArabicAndNeutralizesFormulas` |
| Anciennes lignes ; lignes de l'ancienne API | `AuditLogMigrationTests` |
| Catalogue complet (SC-007) ; repli Java = SQL | `ActivityCatalogTests` ; `AuditLogFoldTests` |
| 50 000 lignes (SC-004) | `AuditLogVolumeTests` |
| Non-régression (FR-025) | `DashboardTests`, `CashBookIntegrationTest`, test de purge existant |

## Vérification manuelle (390 px puis 1440 px)

1. En administrateur, passer un compte d'Éditeur à Trésorier, puis ouvrir « Journal d'activité » : première ligne « a changé
   un rôle », nom de la personne, « Éditeur → Trésorier », « Utilisateurs », « à l'instant ».
2. Modifier le montant et la catégorie d'une dépense : le détail montre les deux avant / après, et rien d'autre.
3. Filtrer sur « Caisse », rechercher « 8500 », puis réinitialiser.
4. Exporter : même nombre de lignes que l'écran ; l'export apparaît en tête après rechargement.
5. Ouvrir une activité dont une valeur est en arabe : la flèche va bien de l'ancienne à la nouvelle.
6. En éditeur puis en trésorier : aucune entrée de menu ; `/admin/activity` est refusé.
7. Avec 50 000 lignes, en réseau mobile simulé : ouverture, filtre et recherche en moins de 2 s (SC-004).
8. De 360 à 1920 px : aucun défilement horizontal ; axe sans violation.

## État de départ (2026-12-24, avant tout code de la spec)

Java 25, Node 24, base Testcontainers. PR #66 non fusionnée, `origin/main` sans nouveau commit.

- `./mvnw verify` : 1 échec sur 1 249. `ActionDisplayFeaturedPhotoTests.featuredActionCarriesWideImage` est instable : il
  refuse « -f » dans une adresse d'image qui contient un UUID aléatoire. Relancé seul, il passe.
- `npm test`, projet `site` : 1 échec sur 237, reproductible. `home.spec.ts`, « affiche la page de maintenance en 503 » :
  la page de maintenance n'est pas encore rendue quand le test la lit (sans rapport avec le journal).
- `npm test` s'arrête au premier projet en échec : `admin` et `ui` sont à lancer séparément.

Les deux tests sont stabilisés dans un commit à part.

## Résultats (2026-12-24, après fusion de la SPEC 013.1)

- `./mvnw verify` : 1 314 tests, 0 échec (après intégration de la SPEC 014.1). Front : `admin` 656, `ui` 208, `site` 237, 0 échec.
- E2E, base neuve, mobile et ordinateur : suite complète passée avant la fusion de la SPEC 013.1 ; après la fusion, parcours du
  journal, de l'accueil, du menu, de la caisse, des cotisations, des cartes et des rapports. `media`, `media-crop` et le PDF
  de `receipt-viewer` échouent sur le backoffice construit et passent sur `ng serve admin`.
- 50 000 lignes (SC-004), mobile 4G lente et processeur ralenti 4 fois : filtre 0,3 s, recherche 0,7 s, ouverture depuis le menu
  0,5 s, rechargement complet 1,9 s.
- Lighthouse de `/activity` : LCP 1,96 s (mobile), 0,46 s (ordinateur) ; accessibilité 100.
- Aucun défilement horizontal de 360 à 1920 px, avec un détail long et des valeurs arabes ; axe sans violation.
- Opération de caisse modifiée : anciens et nouveaux montants au journal, bénéficiaire sans valeur (`activity.spec.ts`).
- Maquette comparée (`BO-Mobile-Journal`, `BO-PC-Journal`), aucun écart bloquant. Corrigés après accord du porteur du projet : type et
  signe d'une opération, bords du tableau, initiales, hauteur des lignes. Gardé : le montant d'une opération modifiée. Les polices
  de la maquette, absentes de tout le backoffice, sont traitées dans une PR à part.
