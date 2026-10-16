# Quickstart — Constat et résultats

Validation de bout en bout. API : [contracts/findings-api.yaml](contracts/findings-api.yaml) ; données :
[data-model.md](data-model.md).

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d   # PostgreSQL, Mailpit
cd api && ./mvnw spring-boot:run                 # applique V005__findings.sql
cd web && npm run start:site                     # http://localhost:4200
cd web && npm run start:admin                    # http://localhost:4300
```

Un compte administrateur et un compte Éditeur existent (SPEC 001).

## Parcours (mobile 390 px puis desktop 1440 px)

1. **Rien de publié** : `/fr` et `/ar` montrent le repère à la place du titre et du texte de la section « Constat » ;
   ni grands chiffres ni « Les premiers résultats ».
2. **Enregistrer** (`/findings`) : titre, texte, deux chiffres (`0 %`, `14 %`), trois résultats, « Enregistrer » →
   état « Brouillon », site inchangé. Un troisième chiffre : bouton désactivé, « 2 maximum ». *(US1-1, US1-3)*
3. **Admis > total** : 40 / 34 → « Le nombre d'admis ne peut pas dépasser le total », rien d'enregistré. *(US2-3)*
4. **Réordonner** : glisser une ligne (desktop) ou « Monter » (mobile, clavier) puis enregistrer ; l'ordre est gardé.
   *(US2-2)*
5. **À confirmer** : cocher sur un résultat → carte surlignée, en-tête « 1 à confirmer ». *(US3-2)*
6. **Aperçu** : la page s'ouvre sur `#findings`, bandeau « Aperçu — non publié », accroche publiée inchangée.
   *(US1-4)*
7. **Publier** : confirmation listant le résultat à confirmer (et les champs arabes vides) → « Publier quand même ».
   `/fr` affiche `0 %`, `14 %` (compté), `[57] / 73` sans animation, dans la minute ; état « Publié ». *(US1-2, US3-1,
   US3-3, US4)*
8. **Arabe incomplet** : un résultat sans libellé AR est absent de `/ar`, présent sur `/fr`.
9. **Éditeur** : `/findings` absent du menu ; `GET /api/admin/findings` → 403.
10. **Mouvement réduit** : avec `prefers-reduced-motion: reduce`, les nombres s'affichent directement.

## Correspondance scénarios → tests

| Scénario | Test |
|---|---|
| US1-1, US1-5, SC-003 | `FindingsSaveTests` (API), E2E `findings.spec.ts` |
| US1-2, SC-001 | `FindingsPublicationTests`, `FindingsDisplayTests`, E2E |
| US1-3, FR-005 | `FindingsValidationTests` (bornes), `findings.spec.ts` (Vitest : bouton désactivé) |
| US1-4, FR-011 | `FindingsPreviewTests` (jeton de finalité, accroche non concernée), `PreviewTokenTests` |
| US2-1, US2-5 | `FindingsSaveTests`, `FindingsDisplayTests` |
| US2-2, FR-006 | `FindingsSaveTests` (ordre), Vitest (Monter / Descendre, glisser), E2E |
| US2-3, US2-4, SC-004 | `FindingsValidationTests`, Vitest (erreur sous le champ, saisie conservée) |
| US3-1, FR-007 | `FindingsDisplayTests`, Vitest `cjd-findings` (crochets, pas d'animation) |
| US3-2, US3-3, FR-008, SC-005 | Vitest écran (pastille, surlignage, confirmation), E2E |
| US3-4, FR-009 | `FindingsDashboardCountTests` (`FindingsApi.toConfirmCount`) |
| US4-1 à US4-5, FR-010, FR-012 | `FindingsStateTests`, `IncompleteArabicFindingsTests`, Vitest écran |
| US4-6, FR-020, SC-007 | `FindingsAuditLogTests` |
| FR-001, SC-006 | `FindingsAuthorizationsTests` (401, 403 sur les 4 routes, 403 avant le corps) |
| FR-013 | `FindingsCacheTests` (cache vidé après publication) |
| FR-014 | `FindingsDisplayTests` (filtrage par langue, blocs vides), Vitest `cjd-findings` |
| FR-015 | Vitest `count-up` (mouvement réduit, valeur finale dans le HTML), test SSR |
| FR-016, FR-017, FR-019 | `FindingsValidationTests` |
| FR-018 | `FindingsConcurrencyTests` |
| FR-021, constitution II | E2E mobile **et** desktop, balayage 360-1920 px (`widths.spec.ts`), axe FR et AR |
| Contrat | `FindingsContractTests` (API), `findings.contract.spec.ts` (admin et site) |
