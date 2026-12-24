---

description: "Tâches de la SPEC 008.1 — Pages secondaires du site en arabe"
---

# Tasks: Pages secondaires du site en arabe

**Input**: documents de `/specs/008.1-pages-secondaires-ar/` — plan.md, spec.md, research.md (R-xx), data-model.md,
contracts/ui-components.md, contracts/arabic-review.md, quickstart.md

**Prerequisites**: SPEC 008, 010, 015 et 021 livrées ; planches arabes lues dans l'artifact le 2026-12-24.

**Tests**: INCLUS (principe IX) ; table scénario → test dans `quickstart.md`.

**Organization**: par user story. Aucun changement dans `api/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : fichiers différents, aucune dépendance sur une tâche non terminée
- Abréviations : `site/` = `web/projects/site/src/app/`, `i18n/` = `web/projects/site/src/i18n/`,
  `ui/` = `web/projects/ui/src/lib/`, `e2e/` = `web/e2e/`
- Pages françaises et backoffice inchangés (FR-012) : ne pas modifier les attentes de leurs tests existants
- Vocabulaire : « bilan » pour le contenu publié, « page Transparence » pour l'écran ;
  « Synthèse publique » reste le nom de l'écran du backoffice
- Ne renommer aucun identifiant de page existant (`#transparency-*`, `#verify-*`, `#verified-code`, `#news`)

## Phase 1: Setup

- [X] T001 Relire les huit planches arabes dans l'artifact (lecture seule) et les comparer à
  `docs/design/sources/Site-{Actualites,Article,Transparence,Verification}{,-Desktop}-AR.dc.html` ; noter tout écart
  nouveau dans `specs/008.1-pages-secondaires-ar/research.md` avant de coder

## Phase 2: Foundational (dictionnaires et exercices, R-05, R-07 et R-10)

**⚠️ CRITICAL** : US2, US3 et US4 en dépendent.

- [X] T002 Écrire `i18n/fr.json` puis `i18n/ar.json` (dans cet ordre : hook i18n-keys) selon `data-model.md` : ajouter
  `news.whatsapp`, `news.facebook`, `transparency.labelSeparator`, `transparency.partSeparator`,
  `verifyCard.codeVerified` (« Code » en français), `verifyCard.dateTime` ; changer les valeurs arabes de `news.read`, `transparency.expenses`,
  `transparency.funders`, `transparency.donate`, `transparency.empty`. Aucune valeur française existante ne change.
  `transparency.donations` et `donationsOne` attendent T014. Créer aussi `site/shared/isolate-years.ts` et son test
  `isolate-years.spec.ts` (R-10) : en arabe, chaque « AAAA-AAAA » est isolé ; en français, texte identique (FR-007)

**Checkpoint** : `cd web && npx ng test site --watch=false` vert ; seules des attentes arabes ont pu être adaptées.

---

## Phase 3: User Story 1 — Passer d'une langue à l'autre sans quitter la page (Priority: P1) 🎯 MVP

**Goal** : prouver que le sélecteur garde la page sur les trois pages secondaires. Le code est attendu correct (R-02) ; un
test en échec se corrige dans la page concernée.

**Independent Test** : depuis une actualité, `/fr/transparence` et la vérification d'une carte, passer à l'arabe et revenir,
avec et sans JavaScript.

- [X] T003 [P] [US1] Créer `site/pages/news/news-page.spec.ts` : lien de langue `/ar/actualites/<slug>` si `hasArabic`,
  `/ar` sinon (US1-5) ; liens alternatifs `hreflang` vers l'arabe seulement s'il existe (FR-003)
- [X] T004 [P] [US1] Compléter `site/transparency/transparency-page.spec.ts` : lien `/ar/transparence` si `languages`
  contient `ar`, `/ar` sinon (US1-5)
- [X] T005 [P] [US1] Compléter `site/verify-card/verify-card-page.spec.ts` : le lien garde le code normalisé, et mène à
  `/ar/verifier` sans code (US1-3)
- [X] T006 [P] [US1] Étendre `e2e/news.spec.ts` : actualité bilingue, aller-retour FR → AR → FR sur le même slug avec `lang`
  et `dir` corrects (US1-1, US1-2) ; `#news` conservé depuis l'accueil (US1-4) ; actualité sans arabe → `/ar`, jamais 404,
  et absente de `/ar` (US1-5, US2-7) ; même aller-retour sans JavaScript (US1-6)
- [X] T007 [US1] Étendre `e2e/transparency.spec.ts` dans le parcours existant (le bilan publié est commun à toute la base,
  pas de test parallèle) : publié en français seul → `/ar` (US1-5) ; publié dans les deux langues → aller-retour, avec et
  sans JavaScript, et `#transparency` conservé (US1-1, 2, 4, 6) ; jeton d'aperçu conservé une fois l'arabe complété
- [X] T008 [US1] Étendre `e2e/cards-verify.spec.ts` : carte valide, passer à l'arabe puis au français sans ressaisir le
  code, même carte affichée (US1-3) ; même passage sans JavaScript (US1-6)

**Checkpoint** : US1 validée seule ; FR-001 à FR-003 couvertes.

---

## Phase 4: User Story 2 — Lire les actualités et le bilan en arabe (Priority: P1)

**Goal** : montants, pourcentages, accord du nombre de dons, libellés et partage conformes aux planches.

**Independent Test** : actualité et bilan publiés dans les deux langues, comparés aux planches en 390 et 1440 px.

### Tests (écrits d'abord, en échec)

- [X] T009 [P] [US2] Créer `ui/money/money.spec.ts` selon `contracts/ui-components.md` : seul le nombre est isolé
  (`bdi dir="ltr"`), la devise est un élément séparé ; texte « 588 000 MRU » ; sans devise, nombre seul ; axe en ltr et rtl
- [X] T010 [P] [US2] Compléter `ui/stacked-bar/stacked-bar.spec.ts` et `ui/share-bars/share-bars.spec.ts` : pourcentages
  isolés, « < 1 % » compris ; séparateurs du résumé fournis ou par défaut ; attentes existantes inchangées
- [X] T011 [P] [US2] Compléter `site/transparency/transparency-section.spec.ts` : en arabe, 1, 2, 5, 11 et 100 dons donnent
  les cinq phrases de `data-model.md`, 0 don aucune phrase (US2-6, FR-014) ; en français, 1 et 27 dons inchangés ; résumé
  du graphique ponctué en arabe ; libellés des planches (US2-4) ; exercices isolés dans les textes du bilan (FR-007)
- [X] T012 [P] [US2] Compléter `site/components/news/news.spec.ts` : « اقرأ الخبر », liens `/ar/actualites/…`, première
  carte en grand et suivantes compactes (US2-1)

### Implémentation

- [X] T013 [US2] Créer `ui/money/money.ts` (`UiMoney`, sélecteur `ui-money`, entrées `value` et `unit`), l'exporter dans
  `web/projects/ui/src/public-api.ts`, puis l'utiliser dans `ui/stacked-bar/stacked-bar.ts` (entrées `labelSeparator` = `' : '`
  et `partSeparator` = `', '`) et `ui/share-bars/share-bars.ts` ; isoler les pourcentages
- [X] T014 [US2] Remplacer `transparency.donations` et `donationsOne` par `donations.{one,two,few,many,other}` dans
  `i18n/fr.json` puis `i18n/ar.json` ; dans `site/transparency/transparency-section.ts`, choisir la clé par
  `Intl.PluralRules`, utiliser `ui-money` pour les totaux et le restant, passer les séparateurs au graphique et appliquer
  `isolateYears` aux quatre textes du bilan (R-03, R-06, R-07, R-10)
- [X] T015 [US2] Dans `site/pages/news/news-page.ts`, remplacer « WhatsApp » et « Facebook » codés en dur par
  `news.whatsapp` et `news.facebook` ; compléter `site/pages/news/news-page.spec.ts` : fil d'Ariane, date, partage,
  « ادعمونا » et autres actualités en arabe, liens internes en `/ar` (US2-2)
- [X] T016 [US2] Étendre `e2e/news.spec.ts` sur la page arabe : copie du lien, bouton et message en arabe, lien copié en
  `/ar/actualites/<slug>` (US2-3) ; axe et absence de défilement horizontal ; aucun français dans `main` par
  `expectNoFrench`, à créer dans `e2e/support.ts` (R-11, SC-003)
- [X] T017 [US2] Étendre `e2e/transparency.spec.ts` sur `/ar/transparence` : la devise est à gauche du nombre, par
  comparaison des positions à l'écran, et à droite sur `/fr/transparence` (US2-4) ; mêmes positions, `dir="rtl"` et boutons
  masqués en rendu d'impression (US2-5) ; « 2025-2026 » non inversé et « % » à droite du nombre (FR-007) ; `expectNoFrench`
  (SC-003) ; axe et absence de défilement horizontal. Pour clore US2, capturer la section Actualités, une actualité et la
  page Transparence en 390 et 1440 px et les comparer aux six planches (FR-004) ; noter les écarts dans
  `specs/008.1-pages-secondaires-ar/research.md` et soumettre à l'utilisateur ceux que la spec ne traite pas

**Checkpoint** : `ui`, `site` et `admin` verts, sans modification des attentes françaises ni backoffice.

---

## Phase 5: User Story 3 — Vérifier une carte en arabe (Priority: P1)

**Goal** : statut en arabe puis en français, dates et libellés des planches.

**Independent Test** : ouvrir en arabe une carte valide, expirée, révoquée, remplacée et un code inconnu.

- [X] T018 [US3] Compléter `site/verify-card/verify-card-page.spec.ts` (en échec d'abord) : pour `VALID`, `EXPIRED`,
  `REVOKED`, `REPLACED`, `NOT_FOUND`, « limité » et « indisponible », titre arabe puis français marqué `lang="fr"` (US3-1,
  FR-010) ; nom tel qu'imprimé, numéro et code isolés de gauche à droite (US3-2) ; exercice isolé dans la phrase de statut
  (FR-007) ; « أغسطس » dans la date de fin ; heure « على الساعة 10:24 » ;
  « كيف تتحقق من بطاقة » présent (US3-3) ; page française inchangée
- [X] T019 [US3] Dans `site/news/format-date.ts`, ajouter la date et l'heure sur 24 h d'un instant au fuseau
  `Africa/Nouakchott` ; dans `site/verify-card/verify-card-page.ts`, utiliser ce format à la place de `ar-MR`, assembler
  date et heure par `verifyCard.dateTime`, appliquer `isolateYears` à l'exercice et afficher `verifyCard.codeVerified` à
  partir de 1024 px, `verifyCard.code` en dessous (R-04, R-05, R-10). Les dates françaises restent identiques
- [X] T020 [US3] Étendre `e2e/cards-verify.spec.ts` en arabe : carte valide avec statut arabe puis français, encart
  d'explication visible sur desktop, nom inchangé (US3-1 à US3-3) ; exercice non inversé, par comparaison des positions à
  l'écran (FR-007) ; `expectNoFrench` (SC-003) ; axe et absence de défilement horizontal. Pour clore US3, comparer les
  captures en 390 et 1440 px aux deux planches (FR-004), écarts traités comme en T017

**Checkpoint** : les quatre écrans arabes suivent leurs planches.

---

## Phase 6: User Story 4 — Mettre en ligne des textes arabes relus (Priority: P2)

**Goal** : liste de relecture à jour et condition visible avant la mise en ligne.

**Independent Test** : une personne arabophone sans accès au code relit la liste et y note ses corrections.

- [X] T021 [US4] Créer `web/scripts/arabic-review.test.mjs` (en échec d'abord) selon `contracts/arabic-review.md` : tous les
  textes couverts, avec écran, français et arabe (US4-1) ; colonnes croisées pour `verifyCard.status.*.other` et
  `nav.languageOther`, donc aucun arabe dans la colonne française ni l'inverse ; correction vidée une fois reportée ; autres
  corrections, relecteur, date et accord conservés à la
  régénération (US4-2) ; `--check` à 0 si la liste est à jour, à 1 sinon ; relecture absente non bloquante ; clé manquante
  nommée
- [X] T022 [US4] Créer `web/scripts/arabic-review.mjs` et la commande `review:ar` dans `web/package.json`
- [X] T023 [US4] Générer `docs/relecture/008.1-textes-arabes.md` après T002, T014 et T019 ; relecteur `[À DÉSIGNER]`, points
  à trancher : noms des mois et formes du nombre de dons ; consigne avec les étapes de report des corrections (US4-2)
- [X] T024 [P] [US4] Ajouter au job front de `.github/workflows/ci.yml` les tests `scripts/*.test.mjs` et
  `npm run review:ar -- --check`
- [X] T025 [P] [US4] Ajouter à `docs/runbooks/mise-en-production.md` le point à cocher « textes arabes relus » : accord
  consigné et empreinte relue identique à l'empreinte actuelle, avec lien vers la liste (US4-3)

**Checkpoint** : liste prête à remettre au relecteur ; la relecture elle-même revient au bureau.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T026 Ajouter à `e2e/widths.spec.ts` une actualité arabe à titre long, `/ar/transparence` et `/ar/verifier`, de 360 à
  1920 px (FR-013, SC-004). Données créées par l'API : actualité `e2e-` dépubliée à la fin ; bilan publié avec des textes
  arabes de test, après avoir noté l'état de publication, puis remis dans cet état même si le test échoue (reprendre le
  mécanisme de `e2e/transparency.spec.ts`)
- [ ] T027 Lancer `npm run build`, `npm test`, `npm run e2e`, les tests de scripts et `--check` depuis `web/` ; vérifier par
  `git diff main` qu'aucune attente française ou backoffice n'a changé (FR-012)
- [ ] T028 Mesurer Lighthouse, mobile et desktop, sur les trois pages arabes ; noter les résultats dans
  `specs/008.1-pages-secondaires-ar/quickstart.md` (SC-005) ; si le LCP atteint 2,5 s ou si l'accessibilité est sous 95,
  corriger et mesurer de nouveau avant T029
- [ ] T029 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff, corriger les points bloquants et relancer ;
  lancer `verification-maquette` et soumettre ses écarts avant toute correction (`.claude/rules/qualite-revues.md`)
- [ ] T030 Passer `specs/008.1-pages-secondaires-ar/spec.md` à « Implemented », mettre la carte Trello à jour et ouvrir la PR
  avec les hypothèses et le relecteur `[À DÉSIGNER]`

---

## Dependencies & Execution Order

- **T001 → T002**, puis US1, US2 et US3 peuvent avancer séparément ; US1 ne dépend que de T001.
- **US2** : T009 à T012 → T013 → T014 → T017 ; T003 → T015 → T016.
- **US3** : T018 → T019 → T020. T018 suit T005 (même fichier). T020 crée `expectNoFrench` si T016 n'est pas encore faite.
- **US4** : T021 → T022 → T023 ; T023 attend les textes définitifs (T002, T014, T019) ; T024 attend T023.
- **Fichiers partagés, à traiter dans l'ordre** : `e2e/news.spec.ts` (T006, T016), `e2e/transparency.spec.ts` (T007, T017),
  `e2e/cards-verify.spec.ts` (T008, T020), dictionnaires (T002, T014).
- **Phase 7** : après toutes les stories, dans l'ordre T026 à T030.

## Parallel Example

```text
US1 : T003, T004, T005, T006 ensemble ; puis T007, T008
US2 : T009, T010, T011, T012 ensemble
US4 : T024 et T025 ensemble, après T023
```

## Implementation Strategy

1. **MVP** : T001 et US1. La preuve du changement de langue est livrable seule, sans changement visible.
2. **US2**, puis **US3** : corrections visibles, validées écran par écran.
3. **US4** : la liste est générée une fois les textes arabes fixés.
4. Phase 7, revues et PR. La relecture par un arabophone se fait ensuite, avant la mise en ligne.
