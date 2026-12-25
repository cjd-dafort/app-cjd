# Tasks: Écrans fiables sur connexion lente

**Input**: Design documents from `/specs/029-connexion-lente/` : [plan.md](plan.md), [spec.md](spec.md),
[research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: un test par scénario d'acceptation (constitution IX), écrit avant la correction et vu en échec.

## Phase 1: Setup

- [x] T001 Construire `web/` et préparer une base E2E neuve distincte de la base de développement (quickstart.md, « Prérequis »)

## Phase 2: Fondations

- [x] T002 Fonction partagée qui retarde les réponses d'une adresse dans `web/e2e/support.ts` (R-06)

## Phase 3: US1 — Saisir le barème sans perdre un montant (P1, MVP)

**Goal**: aucune saisie effacée à l'insu de l'administrateur. **Independent Test**: `dues-scale.spec.ts`, montants retardés de 1,5 s.

- [x] T003 [P] [US1] Tests dans `web/projects/admin/src/app/pages/dues/scale-page.spec.ts` : champs en lecture seule et message pendant le chargement (scénario 1), modifiables ensuite (2), lecture seule et focus gardé pendant l'enregistrement (3), saisie intacte après un refus (4), lecture seule après un chargement en échec (5), erreur d'un exercice abandonné ignorée, axe pendant le chargement
- [x] T004 [P] [US1] E2E mobile et desktop dans `web/e2e/dues-scale.spec.ts` : montants puis enregistrement retardés, rien ne s'écrit ni ne s'efface (SC-001)
- [x] T005 [US1] Lecture seule, message « Chargement du barème… » et erreur de l'exercice choisi seulement, dans `web/projects/admin/src/app/pages/dues/scale-page.{ts,html}` (R-03, R-04)

## Phase 4: US2 — Ouvrir le menu du site du premier coup (P1)

**Goal**: un seul appui, même avant que la page soit prête. **Independent Test**: `site.spec.ts`, scripts retardés de 400 ms.

- [x] T006 [P] [US2] Tests dans `web/projects/site/src/app/components/site-header/site-header.spec.ts` : menu ouvert avant le démarrage du composant repris tel quel (scénarios 1 et 3), fermé sans appui (4), ouverture, lien, Échap et clic extérieur comme aujourd'hui (5), axe en FR et AR
- [x] T007 [US2] E2E dans `web/e2e/site.spec.ts`, FR et AR : 8 premiers appuis sur 8 ouvrent le menu, second appui le ferme, deux appuis précoces le laissent fermé, aucun appui le laisse fermé, clavier, axe menu ouvert (scénarios 1 à 4, SC-002) ; `openMenu` en un seul appui ; nouveau sélecteur dans `web/e2e/widths.spec.ts`
- [x] T008 [US2] Bouton `<details>` / `<summary>` et règle `:has()` dans `web/projects/site/src/app/components/site-header/site-header.ts` (R-01, R-02)

## Phase 5: US3 — Ouvrir l'historique d'une action sans attendre (P2)

**Goal**: le premier clic ouvre l'historique. **Independent Test**: `action-history.spec.ts`, action retardée de 1,5 s.

- [x] T009 [P] [US3] Tests dans `web/projects/admin/src/app/pages/actions/action-editor.spec.ts` : clic pendant le chargement sans confirmation (scénarios 1 et 4), confirmation gardée pour une action modifiée (3)
- [x] T010 [P] [US3] E2E dans `web/e2e/action-history.spec.ts` : clic pendant le chargement, au rechargement et juste après la création, sur ordinateur ; lien absent pendant le chargement au téléphone (scénarios 1, 2, 4, SC-003)
- [x] T011 [US3] Navigation d'après l'adresse et confirmation seulement pour l'action chargée, dans `web/projects/admin/src/app/pages/actions/action-editor.ts` (R-05)

## Phase 6: Finitions, revues et PR

- [x] T012 `npm run build && npm test` dans `web/`, formatage compris
- [x] T013 Tous les parcours touchés sur base neuve (`dues-scale`, `dues`, `action-history`, `site`, `news`, `widths`) et contrôle que les parcours ralentis échouent avec l'ancien code (FR-012)
- [x] T014 Mesures Lighthouse de l'accueil, mobile et desktop (SC-004)
- [x] T015 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; comparaison avec la maquette (consultative) faite le 2026-12-25, après la fusion : aucun écart bloquant sur les parties modifiées ; écarts antérieurs de l'en-tête soumis à l'utilisateur
- [x] T016 Statut de `specs/029-connexion-lente/spec.md`, carte Trello et ouverture de la PR
- [x] T017 Contrôle à la main sur iPhone, avec et sans VoiceOver (quickstart.md, contrôle 4) — par l'utilisateur, sur la recette (version de la PR #83 ou suivante) ; « Chargement du barème… » à écouter aussi. Validé par l'utilisateur le 2026-12-25, sans résultat détaillé consigné. Par ailleurs, parcours du menu, du barème et de l'historique verts dans WebKit 27.2 au format téléphone, ce qui ne remplace ni Safari sur iPhone ni VoiceOver
- [x] T018 Suite du contrôle dans WebKit (2026-12-25) : bouton du menu en `display: block` et zone d'annonce du barème affichée vide avant son texte, un E2E chacun (FR-002, FR-007) ; fusionné (PR #83)

## Dependencies

- T002 avant T004, T007 et T010. Les trois récits sont ensuite indépendants.
- Dans chaque récit, les tests précèdent la correction : T003-T004 → T005 ; T006-T007 → T008 ; T009-T010 → T011.
- T012 à T016 après les trois récits ; T017 sur la recette, après la fusion.

## Parallel Example

T003, T006 et T009 portent sur des fichiers différents et peuvent être écrits ensemble ; de même T004 et T010 après T002.

## Implementation Strategy

US1 seule est livrable (MVP) : c'est la seule qui touche à des montants. US2 puis US3 s'ajoutent sans dépendance.
