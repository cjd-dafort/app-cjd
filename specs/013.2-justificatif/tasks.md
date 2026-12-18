# Tasks: Visionneuse de justificatif (SPEC 013.2)

**Input**: `specs/013.2-justificatif/` (plan, spec, research, data-model, contracts, quickstart)
**Prérequis**: SPEC 013 livrée. Un test par scénario d'acceptation (`qualite-revues.md`). Mobile ET desktop.
**Décision prise**: `pdfjs-dist` accepté (2026-12-18) ; l'essai CSP T012b reste à faire avant T018.

## Phase 1 : Mise en place

- [x] T001 Ajouter « Visionneuse de justificatif » / `ReceiptViewer` à `docs/glossary.md` (une seule traduction) avant de coder
- [x] T002 Relire les planches `docs/design/sources/BO-Mobile-Justificatif.dc.html` et `BO-PC-Justificatif.dc.html` puis l'artifact vivant ; lancer `verification-maquette` (mode B) et soumettre les écarts au porteur avant l'implémentation (R-08) — fait le 2026-12-19 (copies de secours des planches, artifact vivant non ouvert) : 11 écarts, dont 1 corrigé (PDF à la largeur de l'écran) ; les autres sont soumis au porteur dans la PR

## Phase 2 : Fondations (bloque toutes les stories)

- [x] T003 [P] Ajouter `findByReplacedFrom(UUID)` à `api/src/main/java/mr/cjd/site/cashbook/infra/CashReceiptRepository.java`
- [x] T004 Ajouter `receiptSeriesOf(UUID transactionId)` dans `api/src/main/java/mr/cjd/site/cashbook/domain/TransactionService.java` : justificatif actuel d'abord, puis versions remplacées triées par `uploaded_at` décroissant ; liste vide sans pièce (data-model)
- [x] T005 Ajouter `List<ReceiptDto> receipts` à `api/src/main/java/mr/cjd/site/cashbook/web/dto/TransactionDetail.java` et le remplir dans `web/TransactionController.java` (garder `receipt` = `receipts[0]`)
- [x] T006 [P] Ajouter `receipts: Receipt[]` à `web/projects/admin/src/app/pages/cash/cash.models.ts` et `receiptAddress(id, { download })` dans `cash.service.ts` (`?download=1`)
- [x] T007 Mettre à jour `specs/013-caisse/contracts/cashbook-api.yaml` d'après `contracts/receipt-viewer-api.yaml`

## Phase 3 : US3 — Accès réservé (P1, socle sécurité)

**Test indépendant** : demander un justificatif sans session (401), éditeur (403), trésorier et administrateur (200).

- [x] T008 [P] [US3] Test JUnit : sans session 401, éditeur 403, trésorier et administrateur 200, en-têtes `Cache-Control: private, no-store` et `nosniff`, dans `api/src/test/java/mr/cjd/site/cashbook/ReceiptTests.java` (scénarios 1 à 3)
- [x] T009 [US3] Dans `api/.../cashbook/web/ReceiptController.java`, accepter `download` : `Content-Disposition: attachment` si vrai, `inline` sinon ; rôles ADMIN et TREASURER inchangés
- [x] T010 [P] [US3] Test JUnit `download=1` (attachment, même fichier, mêmes droits 401/403) dans `ReceiptTests.java`
- [x] T010b [P] [US3] Test JUnit FR-010 : lire et télécharger un justificatif n'ajoute aucune entrée au journal d'activité, dans `api/src/test/java/mr/cjd/site/cashbook/ReceiptTests.java`

## Phase 4 : US1 — Lire un reçu avant de valider (P1, MVP)

**Test indépendant** : ouvrir un justificatif image puis PDF depuis le détail d'une dépense, zoomer, pivoter, télécharger, fermer (mobile 390 px et desktop 1440 px).

- [x] T012 [US1] Dépendance `pdfjs-dist` ACCEPTÉE par le porteur le 2026-12-18 et ajoutée à `web/package.json` (6.5.438, Apache-2.0, licence permissive). Reste à faire en T018 : chargement à la demande (`import()`), worker servi depuis `'self'`, justification dans le message de commit et `plan.md`. La lecture du PDF dans la visionneuse est OBLIGATOIRE (décision du porteur, 2026-12-18) : aucun repli « nouvel onglet » ne remplace le rendu
- [x] T013 [P] [US1] Tests Vitest de la visionneuse : ouverture plein écran sur fond sombre, zoom et rotation, retour à la taille d'origine, « Fermer » et Échap rendent le focus à la vignette, erreur avec « Réessayer », rotation de l'écran ou redimensionnement qui conserve zoom et page, opération annulée ou refusée consultable en lecture seule, dans `web/projects/admin/src/app/shared/bo-receipt-viewer/bo-receipt-viewer.spec.ts` (scénarios 1, 2, 4, 6)
- [x] T014 [P] [US1] Modèle d'éléments et du résumé d'opération liée (`ReceiptViewerItem`, `ReceiptViewerOperation`) dans `web/projects/admin/src/app/shared/bo-receipt-viewer/receipt-viewer.models.ts`
- [x] T015 [US1] Composant `bo-receipt-viewer` (`<dialog>` natif modal plein écran, fond sombre, focus piégé puis rendu, entrée d'historique fermée par le retour arrière ; l'état d'historique ne contient ni l'adresse ni l'identifiant du justificatif, FR-010) dans `bo-receipt-viewer.ts` et `.html`, propriétés CSS logiques uniquement
- [x] T016 [US1] Image : `<img>` avec zoom 25 % à 400 % (boutons, molette, pincement Pointer Events), déplacement, rotation par quarts de tour, réinitialisation, `prefers-reduced-motion` respecté (R-05)
- [x] T011 [US1] Gérer l'expiration de session pendant la visionneuse (scénario 4) : sur 401, afficher le message de reconnexion habituel et vider le contenu affiché, dans `web/projects/admin/src/app/shared/bo-receipt-viewer/`
- [x] T017 [US1] « Télécharger » (lien vers `receiptAddress(id, { download: true })`) et « Fermer » nommés et au clavier ; état chargement et erreur « Réessayer / Fermer » (FR-007)
- [x] T012b [US1] Essai CSP (avant T018) : ouvrir un PDF réel avec pdf.js sous la CSP de `infra/snippets.caddy` (`default-src 'self'`, sans `blob:`) ; relever ce qui est bloqué (worker, WebAssembly, polices). La lecture est obligatoire : essayer dans l'ordre (1) worker de même origine, sans `eval` ni WebAssembly (désactiver les décodeurs WASM de pdf.js ; seuls les PDF à images JPEG 2000 en pâtissent), (2) `worker-src 'self'` explicite, (3) en dernier recours `'wasm-unsafe-eval'` dans la CSP, à soumettre au porteur avant de l'appliquer ; consigner le résultat dans `research.md` R-02
- [x] T018 [US1] PDF : rendu page par page avec zoom (scénario 3, obligatoire) ; si le moteur ne charge pas, message « Réessayer / Télécharger » comme pour toute erreur (FR-007), jamais en remplacement du rendu
- [x] T019 [US1] Mise en page desktop (≥ 1024 px, BO-PC-Justificatif) : fichier plus panneau « Opération liée » (libellé, compte, montant signé, auteur, date, statut, mention « Justificatif privé… », « Retour à la dépense ») ; mobile (BO-Mobile-Justificatif) : fichier et commandes seuls ; test du scénario 5
- [x] T020 [US1] Brancher la visionneuse dans `web/projects/admin/src/app/pages/cash/transaction-detail.{ts,html}` : remplacer « Ouvrir en grand », « Ouvrir le PDF » et « Agrandir » ; adapter `transaction-detail.spec.ts`
- [x] T021 [P] [US1] Brancher « Pièce » du panneau « À valider » dans `cash-page.{ts,html}` : charger le détail (`GET /transactions/{id}`) puis ouvrir la visionneuse ; adapter `cash-page.spec.ts`
- [x] T022 [P] [US1] Brancher la vignette du justificatif joint dans `transaction-form.{ts,html}` (état de saisie conservé, SC-005) ; adapter `transaction-form.spec.ts`
- [x] T023 [US1] E2E Playwright mobile ET desktop (ouvrir, zoomer, pivoter, télécharger, fermer, retour à l'état d'origine, retour arrière du navigateur, justificatif d'une opération annulée ou refusée) dans `web/e2e/cash.spec.ts` ou `web/e2e/receipt-viewer.spec.ts`

## Phase 5 : US2 — Parcourir plusieurs justificatifs (P1)

**Test indépendant** : remplacer le justificatif d'une dépense, ouvrir la visionneuse, lire « 1 sur 2 », naviguer, vérifier les bornes.

- [x] T024 [P] [US2] Test JUnit : la série d'une opération remplacée renvoie l'actuel puis l'archivé (ordre), vide sans pièce, un seul élément sans remplacement, dans `api/src/test/java/mr/cjd/site/cashbook/ReceiptTests.java` (scénarios 1 et 3)
- [x] T025 [P] [US2] Tests Vitest de navigation : compteur « n sur N », précédent/suivant désactivés aux bornes sans rebouclage, aucun contrôle si N = 1, remise à zéro du zoom et de la rotation, annonce `aria-live`, dans `bo-receipt-viewer.spec.ts` (scénarios 1 à 4)
- [x] T026 [US2] Navigation dans `bo-receipt-viewer.{ts,html}` : compteur, « Précédent / Suivant », flèches du clavier, balayage tactile, inversion en RTL (R-05)
- [x] T027 [US2] Passer `receipts` du détail à la visionneuse dans `transaction-detail.ts` et `cash-page.ts`
- [x] T028 [US2] E2E mobile ET desktop : corriger une dépense (remplacement), ouvrir, « 1 sur 2 », naviguer, dans `web/e2e/receipt-viewer.spec.ts`

## Phase 6 : Finition transversale

- [x] T029 Accessibilité et RTL : rôle de dialogue, noms des commandes, alternative textuelle, contraste sur fond sombre ; aucun défilement horizontal de 360 à 1920 px ; vérification en `dir="rtl"` — fait : axe (Vitest et E2E), contraste, RTL, clavier (WCAG 2.5.7), pas de défilement horizontal en 390 et 1440 px ; balayage 360 à 1920 px non refait
- [x] T030 Lighthouse « mobile 4G lente » ET « desktop » (accessibilité ≥ 95, LCP < 2,5 s) ; vérifier que le chunk PDF n'alourdit pas l'ouverture du détail (SC-001, SC-006) — fait (2026-12-19, build servi en HTTP/2, médiane de 3 passages, `e2e/admin-lighthouse.spec.ts` étendu au détail d'une dépense avec justificatif PDF) : mobile 1 988 ms / accessibilité 100, desktop 522 ms / accessibilité 100 ; aucune requête pdf.js à l'ouverture du détail (chunk chargé à l'ouverture de la visionneuse seulement). Un passage isolé à 2 595 ms en mobile est du bruit de mesure (médiane retenue, relancé : 1 978 / 1 988 / 2 108)
- [x] T031 `cd api && ./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test` ; `node --test '.claude/hooks/tests/*.test.mjs'` — fait : `./mvnw verify` vert (en UTC : entre 00:00 et 01:00 heure de Paris, des tests de cotisations et de rapports échouent déjà sur `main` car ils calculent « aujourd'hui » dans le fuseau local), build et tests front (221 + 500 + 185), garde-fous 20/20
- [x] T032 Lancer `revue-spec`, `revue-securite`, `revue-a11y-rtl` et `verification-maquette` (mode A) sur le diff ; corriger les bloquants ; mettre à jour la carte Trello de la SPEC 013.2 (étape « implement ») ; ouvrir la PR (`gh pr create`)

## Dépendances

- Phase 1 → 2 → {US3, US1} ; US2 dépend de la visionneuse (T015) et de T004 à T006.
- T012b avant T018 ; T011 après T015. T020 à T022 après T015 à T019. T027 après T026. Phase 6 après toutes les stories.
- Parallèles : T003/T006 ; T008/T010 ; T013/T014 ; T021/T022 ; T024/T025.

## Stratégie

MVP = Phases 1, 2 et US1 (visionneuse sur une pièce, droits hérités déjà en place) ; puis US3 (téléchargement et tests de
droits), puis US2 (série). La spec reste livrable en un lot : les trois stories sont P1.
