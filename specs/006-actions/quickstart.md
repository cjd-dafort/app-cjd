# Quickstart — Actions (SPEC 006)

## Prérequis

`docker compose -f infra/compose.dev.yml up -d` ; `cd api && ./mvnw spring-boot:run` ; `cd web && npm run start:site` et
`npm run start:admin`. Un compte ADMIN et un compte EDITOR (SPEC 001) ; une photo d'emplacement `ACTION` avec description FR.

## Vérifications

```bash
cd api && ./mvnw verify            # Action*Tests, SchoolYearTests, modulith
cd web && npm run build && npm test
cd web && npm run e2e -- actions   # mobile 390 px et desktop 1440 px
```

## Scénarios → tests

| Scénario (spec) | Test |
|---|---|
| US1.1 formulaire complet, onglets / colonnes | `action-editor.spec.ts` (mobile et large) |
| US1.2 « Le titre est obligatoire » | `ActionValidationTests`, `action-editor.spec.ts` |
| US1.3 publier → site, onglet de l'année | `ActionPublicationTests`, E2E `actions.spec.ts` |
| US1.4 aperçu avec bandeau | `ActionPreviewTests`, `actions.spec.ts` (site) |
| US1.5 brouillon invisible des visiteurs | `ActionPublicationTests` |
| US1.6 année préremplie (31/08, 01/09) | `SchoolYearTests`, `school-year.spec.ts` |
| US2.1-2 mise en avant unique | `ActionFeaturedTests`, `actions.spec.ts` (site, grand format) |
| US2.3 réordonner (glisser, Monter / Descendre) | `ActionOrderTests`, `actions-page.spec.ts`, E2E |
| US3.1-4 résultats, mention à la place, admis > total, 4 maximum | `ActionValidationTests`, `cjd-actions.spec.ts`, `action-editor.spec.ts`, migration (`CHECK`) |
| US4 « AR incomplet », « 3 / 4 champs » | `ActionContentTests`, `actions-page.spec.ts`, `action-editor.spec.ts` |
| US5.1 dépublier | `ActionPublicationTests`, E2E |
| US5.2-3 supprimer (admin), refus éditeur | `ActionAuthorizationsTests`, `action-editor.spec.ts` |
| US6 liste groupée, filtre, recherche | `actions-page.spec.ts` |
| Verrou optimiste (message nommant l'auteur) | `ActionConcurrencyTests`, `action-editor.spec.ts` |
| SC-002 aucune action publiée sans titre AR | `ActionMigrationTests` (contrainte `CHECK`) + `ActionPublicationTests` |
| FR-018 journal | `ActionAuditTests` |
| Largeurs 360-1920 px sans défilement | `widths.spec.ts` (+ `/actions`, `/actions/new`, site `#actions`) |

## Parcours manuel (≈ 5 min, SC-001)

1. Téléphone (390 px) : Actions → « Nouvelle action » → photo, titre FR, date (année préremplie) → Enregistrer.
2. Onglet العربية : titre AR → Aperçu (bandeau « Aperçu — non publié ») → Publier.
3. Site `/fr#actions` puis `/ar#actions` : l'action est dans l'onglet de son année.
4. Ordinateur : glisser l'action en tête ; le site suit en < 60 s. Dépublier : elle disparaît.
