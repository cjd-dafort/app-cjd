# Quickstart: valider la liste des actions sur mobile (SPEC 006.1)

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run      # données de démonstration (SPEC 025)
cd web && npm run start:admin                             # http://localhost:4300/admin/
```

Se connecter avec un compte éditeur ; ouvrir le backoffice en 390 × 844 puis en 1440 × 900.

## Vérification à la main

1. Toucher l'onglet « Actions » : en-tête blanc collé (titre, « Nouvelle », années avec compteur), année en cours
   sélectionnée, lignes dans une carte (photo carrée, titre, statut, « AR incomplet » le cas échéant, chevron), aide
   sous la carte.
2. Choisir une autre année : la liste suit, les compteurs ne bougent pas.
3. Toucher une action : l'éditeur remplace la liste ; revenir : même année.
4. Toucher « Nouvelle » : éditeur d'une nouvelle action.
5. En 1440 px : mêmes informations dans la colonne de gauche, éditeur à droite.
6. En 360 px : aucun défilement horizontal, y compris avec 4 années (segments à la ligne).

## Tests automatisés

```bash
cd web && npm test                                        # Vitest : ui (segmented-tabs, sortable-list) + admin
npx playwright test e2e/actions-list.spec.ts --project=mobile --project=desktop
npx playwright test e2e/widths.spec.ts                    # /actions de 360 à 1920 px
LH_SCREENS=/actions npm run lighthouse                    # accessibilité ≥ 95, mobile et desktop
npm run build
```

## Scénario → test

| Scénario | Test |
|---|---|
| US1-1 année en cours, photo, titre, statut, « AR incomplet » | `actions-page.spec.ts` ; `e2e/actions-list.spec.ts` (mobile, desktop) |
| US1-2 compteur par année, année sélectionnée annoncée | `actions-page.spec.ts` ; E2E |
| US1-3 changer d'année | `actions-page.spec.ts` ; E2E |
| US1-4 toucher une action ouvre l'éditeur | E2E |
| US1-5 « Nouvelle » ouvre une action vide | E2E |
| US1-6 année conservée au retour | `actions-page.spec.ts` ; E2E (mobile) |
| US1-7 « Modifications non publiées » | `actions-page.spec.ts` |
| SC-001 trois touchers ; en-tête collé (R-02) | E2E (mobile) |
| FR-008 nom accessible d'une ligne | `actions-page.spec.ts` |
| US2-1 mêmes informations sur ordinateur | E2E (desktop) |
| US2-2 éditeur à droite, ligne ouverte mise en évidence | E2E (desktop) |
| Cas limites : liste vide, sans photo, erreur de chargement, filtres et compteurs | `actions-page.spec.ts` |
| Cas limite : plus de deux années (segments à la ligne) | `segmented-tabs.spec.ts` (`maxColumns`, 4 onglets) ; `widths.spec.ts` (années réelles, titre de 140 caractères) |
| Cas limite : trésorier refusé | E2E (`/actions` → onglet absent, API 403) |
| SC-004 largeurs et accessibilité | `widths.spec.ts` ; `admin-lighthouse.spec.ts` ; axe des composants `ui` |
