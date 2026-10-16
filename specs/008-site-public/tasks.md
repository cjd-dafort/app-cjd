---
description: "Tâches de la SPEC 008 — Site public (landing page FR / AR)"
---

# Tasks: Site public (landing page FR / AR)

**Input**: documents de `/specs/008-site-public/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/about-api.yaml, quickstart.md

**Prerequisites**: SPEC 001 à 007 et 016/017/019 livrées (accroche, constat, actions, équipe, partenaires, publics, paramètres, médias, `SecurityCustomization`, `InputNormalizer`, `ui-counted-field`, `ui-sortable-list`, `bo-confirm-dialog`, `bo-form-dialog`, coque du backoffice, helpers E2E)

**Tests**: INCLUS (principe IX) ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) livre l'assemblage de la page avec en-tête, navigation et pied de page ; US7 (À propos) est la seule à toucher la base de données.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `site/` = `api/src/main/java/mr/cjd/site/`, `test/` = `api/src/test/java/mr/cjd/site/`, `admin/` = `web/projects/admin/src/app/`, `site-web/` = `web/projects/site/src/`, `ui/` = `web/projects/ui/src/lib/`
- Environnement : JDK 25 (`~/.sdkman/candidates/java/25-tem`) et Node 22.23.1 (`~/.nvm/versions/node/v22.23.1/bin`) en tête du `PATH`.

## Phase 1: Setup

- [X] T001 Vérifier `docs/glossary.md` (R-02 : `About`, `AboutMission`, `vision`, `presentation`, `actionArea`) — déjà complété
- [X] T002 [P] `api/src/main/resources/application.yml` : cache `about-public` ; l'adresse publique du site est la propriété **existante** `cjd.site-url` (`CJD_SITE_URL`, déjà dans `infra/compose.yml` et `compose.dev.yml`) : aucune variable nouvelle
- [X] T003 [P] Auditer les polices et ressources du site (`site-web/index.html`, `site-web/styles.css`) : aucune ressource ni police d'un domaine tiers (R-07, FR-007) ; sinon auto-héberger les sous-ensembles latin et arabe (`font-display: swap`, précharge de la police des titres) et justifier dans le message de commit _(fait : polices Readex Pro et Bricolage Grotesque auto-hébergées, licence OFL ; aucune n'était chargée jusque-là)_
- [X] T004 [P] Dictionnaires `site-web/i18n/fr.json` et `ar.json` : squelette des clés `nav.*` (existantes, compléter : `transparency`, `menu`, `menuClose`, `skipToContent`), `support.*`, `about.*`, `contact.*`, `footer.*`, `maintenance.*`, `share.*` (test existant d'égalité des clés FR/AR, sinon l'ajouter)

## Phase 2: Foundational

- [X] T005 Directive `site-web/app/shared/reveal.ts` (`cjdReveal` : classe posée à l'entrée dans la fenêtre via `IntersectionObserver`, animation CSS ; état final d'emblée sans `IntersectionObserver`, avec `prefers-reduced-motion: reduce` ou côté serveur — R-10) + `reveal.spec.ts`
- [X] T006 [P] `site-web/app/language.ts` (existant) : ajouter `otherLanguage(lang)` et `anchorHref(lang, hash)` ; spec

## Phase 3: US1 — Comprendre le club en 30 secondes (P1) 🎯 MVP

**Test indépendant** : ouvrir `/fr` et `/ar` ; sections dans l'ordre de FR-002, navigation fonctionnelle, aucune ressource tierce, aucun défilement horizontal.

- [X] T007 [P] [US1] `site-web/app/components/site-header/site-header.ts` : logo (paramètres), navigation (R-14 : constat, actions, qui sommes-nous, équipe, contact), bouton « Faire un don » → `#support`, menu mobile accessible (`aria-expanded`, `aria-controls`, Échap, fermeture au choix d'un lien et au clic extérieur, focus rendu), barre visible à partir de 1024 px, lien d'évitement « Aller au contenu » ; propriétés logiques ; + spec et test axe FR et AR
- [X] T008 [P] [US1] `site-web/app/components/site-footer/site-footer.ts` : nom de l'association et récépissé (paramètres, repère si vide), réseaux et WhatsApp renseignés seulement, liens (constat, actions, qui sommes-nous, nous soutenir), copyright de l'année en cours (FR-009) + spec et axe
- [X] T009 [US1] Navigation selon les sections présentes : `site-web/app/pages/home/nav-sections.ts` (liste calculée ; « Transparence » seulement si présente — FR-013) + spec ; aucune ancre vers une section absente ; `site-web/app/transparency/transparency.service.ts` : réponse « absente » tant que la SPEC 015 n'est pas livrée (remplacée par `GET /api/public/transparence?lang=` à ce moment-là) + spec
- [X] T010 [US1] `site-web/app/pages/home/home.ts` : assembler dans l'ordre de FR-002 (en-tête, accroche, constat, actions, `about`, équipe, `support` (dons, publics, partenariat), partenaires, `contact`, pied de page), avec les ids d'ancre **en anglais** (ADR-0008) : `findings`, `actions`, `about`, `team`, `support`, `partners`, `contact` (ids existants conservés pour ne pas casser les E2E des SPEC 005 à 007), `scroll-margin-top` pour l'en-tête ; retirer le marqueur « Site en construction » et la clé `home.construction`
- [X] T011 [US1] Appliquer `cjdReveal` aux sections et aux éléments listés (missions, fiche, cartes) ; vérifier que `count-up` du constat respecte `prefers-reduced-motion` (SPEC 005) + spec
- [X] T012 [US1] `site-web/server.ts` : `Cache-Control: public, max-age=60, stale-while-revalidate=600` sur les pages `/fr` et `/ar` rendues (jamais sur aperçu ni 503 — R-06) ; redirection `/` testée (`Accept-Language: ar-MR,ar;q=0.9` → `/ar`, `fr`, `en`, vide → `/fr`) + `server.spec.ts` _(fait : `shared/preferred-language.ts` et `shared/page-cache.ts`, avec leurs tests ; `server.ts` ne contient que le câblage)_
- [X] T013 [US1] `web/e2e/site.spec.ts` : ordre des sections, ancres, menu, mobile (390 px) **et** desktop (1440 px), FR et AR ; `widths.spec.ts` : aucun défilement horizontal de 360 à 1920 px sur `/fr` et `/ar` ; aucune requête hors origine ni cookie (FR-007, SC-004) ; `/de` → page « introuvable » ; `/fr#xyz` s'ouvre en haut sans erreur

## Phase 4: US2 — Changer de langue (P1)

**Test indépendant** : sur `/fr#actions`, toucher « عربي » → `/ar#actions`, RTL.

- [X] T014 [P] [US2] `site-web/app/components/language-switch/language-switch.ts` : lien `href` vers l'autre langue ; amélioration progressive ajoutant `location.hash` au clic et à chaque `hashchange` (R-09) ; `lang="ar"` sur « عربي » ; cible ≥ 44 px + spec (avec et sans ancre) et axe
- [X] T015 [US2] `site-web/app/seo/seo.service.ts` (partie langue) : `link rel="canonical"` et `alternate hreflang` réciproques + `x-default` → `/fr`, `lang`/`dir` (existant, vérifier) ; intégré à la route `:lang` + `seo.service.spec.ts`
- [X] T016 [US2] Vérifier le masquage d'un contenu sans traduction AR dans chaque bloc existant (accroche, constat, actions, équipe, publics, partenaires) et le repère pour les champs obligatoires ; ajouter les tests manquants (SC-006) ; test E2E d'une page `/ar` sans texte français hors noms propres et repères

## Phase 5: US3 — Faire un don (P1)

**Test indépendant** : depuis le haut, « Faire un don » mène aux numéros ; « Copier » copie et annonce.

- [X] T017 [US3] `site-web/app/components/support/support.ts` (`id="donation"`) : numéros Bankily et Masrvi via `cjd-donation-number` (existant), nom du bénéficiaire, repère si vide sans bouton ; publics cibles (`cjd-audiences`) et bouton « Proposer un partenariat » (lien fixe `#contact`) ; clés `support.*` FR et AR + spec et axe
- [X] T018 [US3] `donation-number` : vérifier « Copié » 2 s avec annonce `aria-live`, échec du presse-papiers (numéro sélectionné, pas de « Copié »), sans JavaScript (numéro en texte sélectionnable) ; compléter spec et E2E (`site.spec.ts` : un geste depuis le haut — SC-002) _(fait : « Copié » 2 s sur le bouton, annonce `aria-live`)_

## Phase 6: US4 — Parcourir les actions (P1)

**Test indépendant** : onglet « 2024-2025 » ; sans JavaScript, liste complète.

- [X] T019 [US4] Vérifier le composant `actions` dans la page assemblée : onglets d'années (hydratation incrémentale), mise en avant en premier, sans JavaScript toutes les années listées (SPEC 006) ; ajouter l'E2E JavaScript désactivé dans `site.spec.ts`

## Phase 7: US5 — Contacter le club (P1)

**Test indépendant** : « Écrire sur WhatsApp » ouvre `wa.me` avec un message dans la langue.

- [X] T020 [P] [US5] `site-web/app/settings/formats.ts` : `linkWhatsApp(phone, message)` (existant, étendu ; pas de fichier séparé) (R-15 : `https://wa.me/<numéro avec indicatif>?text=` encodé, l'indicatif étant une constante nommée ; vide si téléphone vide) + spec (FR, AR, vide, caractères spéciaux)
- [X] T021 [US5] `site-web/app/components/contact/contact.ts` (`id="contact"`) : téléphone (`display`), second téléphone, e-mail public, siège dans la langue, chacun masqué ou en repère selon SPEC 002 ; bouton WhatsApp ; emplacement `id="contact-form"` sans formulaire inactif ni promesse de réponse (SPEC 009) ; clés `contact.*` (dont le message prérempli FR et AR) + spec et axe

## Phase 8: US6 — Partager le site (P2)

**Test indépendant** : l'aperçu de `/ar` donne titre, description et photo en arabe ; `sitemap.xml` et `robots.txt` répondent.

- [X] T022 [P] [US6] `site/publicsite/TransparencyPresence.java` (port, implémentation par défaut « absent », SPEC 015) ; `SitemapService` (`/fr`, `/ar` + alternatives, « Transparence » seulement si présente ; URL absolues depuis `cjd.site-url`) + `SitemapServiceTests`
- [X] T023 [US6] `SitemapController` (`GET /api/public/sitemap.xml`, `application/xml`) et `RobotsController` (`GET /api/public/robots.txt` : tout autoriser, `Disallow: /api/` et `/admin`, ligne `Sitemap:`) ; sans session ; `Cache-Control` court ; retirer `PingController` s'il n'a plus d'usage (sinon le garder) + `SitemapContractTests` ; `test/` : Modulith verify _(`PingController` conservé : `CjdApplicationTests` et `docs/demarrage.md` s'en servent)_
- [X] T024 [US6] `infra/Caddyfile` : `handle /sitemap.xml` et `handle /robots.txt` → réécriture vers `/api/public/...` puis `reverse_proxy api:8080` ; mettre à jour `infra/CLAUDE.md` si une règle y figure
- [X] T025 [US6] `site-web/app/seo/seo.service.ts` (partie partage) : `Title`, description, `og:*`, `twitter:*` (carte `summary_large_image`), image = photo d'accroche ; sans accroche publiée, nom de l'association seul ; aperçu : `robots noindex` (existant) ; `seo.service.spec.ts` (FR, AR, sans accroche)
- [X] T026 [US6] `site-web/app/seo/json-ld.ts` : `NGO` (nom, logo, URL absolue, `sameAs` = réseaux renseignés, adresse si siège renseigné), sérialisé en JSON sûr dans `<script type="application/ld+json">` (échappement de `<` ; texte jamais interprété) + spec

## Phase 9: US7 — Qui sommes-nous (P2)

**Test indépendant** : modifier la vision FR dans le backoffice ; `/fr#about` la montre en moins d'une minute.

- [X] T027 [US7] Migration `V008__about.sql` (data-model.md : `about` à ligne unique `CHECK (id = 1)` créée **vide** ; `about_mission` ; CHECK de longueur verbatim : titre 90, présentation 400, vision 220, zone d'action 80, mission 80, position 0 à 7) + `test/content/MigrationV008Tests.java`
- [X] T028 [US7] `site/content/domain/AboutValidation.java` (texte brut ; caractères de contrôle et bidi refusés — `InputNormalizer` ; longueurs ci-dessus ; 8 missions au plus ; libellé FR de mission obligatoire) + `AboutValidationTests`
- [X] T029 [US7] Entités `About` (`@Version`, auteur et heure) et `AboutMission`, `AboutRepository`, `AboutChanged`, `AboutCache` (vidé `AFTER_COMMIT`), `AboutAuthorizations` (R-13)
- [X] T030 [US7] `AboutService` (lecture admin, `PUT` atomique avec remplacement de la liste des missions, 409 avec auteur et heure, journal d'activité) + `AboutTests` (enregistrement, refus atomique, 409, droits)
- [X] T031 [US7] `AboutApi`, `AboutDisplay` (champ vide dans la langue = `null`, missions sans libellé dans la langue exclues), `PublicAboutController` (`GET /api/public/about?lang=`, `Cache-Control: public, max-age=30`), `AboutAdminController` + DTO (`AboutAdmin`, `AboutInput`) selon le contrat + `AboutContractTests` + `AboutAuthorizationTests` (401, éditeur 403 sur `PUT`, 200 en lecture)
- [X] T032 [P] [US7] Front admin : `admin/pages/about/about.models.ts`, `about.service.ts` (+ specs)
- [X] T033 [US7] `admin/pages/about/about-page` : onglets FR/AR (mobile), deux colonnes (desktop), titre, présentation, vision, zone d'action avec compteurs (`ui-counted-field`), missions en `ui-sortable-list` (ajout, retrait avec `bo-confirm-dialog`, 8 au plus), lecture seule pour un éditeur, bandeau « Les changements sont publiés immédiatement », erreurs à côté des champs, 409 « recharger la page », lien « Voir sur le site » ; route `/about`, `navigation.ts` : « Qui sommes-nous » delivered (ADMIN en écriture) ; spec ; **signaler l'absence de planche** (R-08) _(écart : pas de `bo-confirm-dialog` pour retirer une mission : le retrait ne touche que le formulaire tant qu'on n'a pas enregistré)_
- [X] T034 [P] [US7] Front site : `site-web/app/about/about.models.ts`, `about.service.ts`, `about.resolver.ts` (repli vide, cache de transfert) + specs ; ajouter le résolveur à la route `:lang`
- [X] T035 [US7] `site-web/app/components/about/about.ts` (`id="about"`) : titre, présentation, vision (citation), missions, fiche (création mise en forme, siège, récépissé depuis les paramètres ; zone d'action depuis `about`) ; repères pour titre/présentation/vision vides ; champs facultatifs vides masqués ; propriétés logiques ; `cjdReveal` ; clés `about.*` FR et AR + spec et axe
- [X] T036 [US7] `web/e2e/about.spec.ts` (mobile et desktop) : modification dans le backoffice puis lecture sur le site FR et AR ; limites ; éditeur en lecture seule ; ajouter la page à `widths.spec.ts`

## Phase 10: Résilience et maintenance (FR-014)

**Test indépendant** : API arrêtée, le site sert la dernière version connue ; sans mémoire, la page de maintenance (503).

- [X] T037 `site-web/app/shared/last-known.interceptor.ts` (serveur uniquement : mémorise la dernière réponse réussie de chaque GET public, 24 h, taille bornée ; la ressert si l'API échoue — R-05) + spec (succès, échec avec mémoire, échec sans mémoire, expiration, bornes)
- [X] T038 `site-web/app/components/maintenance/maintenance.ts` : rendu quand ni accroche ni paramètres ne sont disponibles ; lien WhatsApp seulement si le téléphone est en mémoire ; statut 503, `Retry-After: 60`, `Cache-Control: no-store` (via `RESPONSE_INIT`) ; clés `maintenance.*` FR et AR ; spec et axe
- [X] T039 Test d'intégration serveur (`server.spec.ts` ou E2E avec API simulée) : panne avec mémoire → 200 ; panne sans mémoire → 503

## Phase 11: Polish & cross-cutting

- [X] T040 [P] Lighthouse en intégration continue (déjà en place : `.github/workflows/ci.yml`, `web/lighthouserc.*.json` ; mesuré en local : mobile performance 98 / LCP 1,5 s, desktop performance 100) : `/fr` et `/ar`, profils « mobile 4G lente » et « desktop », seuils LCP < 2,5 s et accessibilité ≥ 95 (SC-001) ; documenter dans `web/CLAUDE.md` si une commande locale est ajoutée
- [X] T041 [P] axe-core sur `/fr` et `/ar` en mobile et desktop dans `site.spec.ts` (SC-003) ; test de non-régression des SPEC 004 à 007 (leurs E2E restent verts)
- [X] T042 Revue des textes en dur : aucune chaîne d'interface hors `i18n/*.json` dans `site-web/app/components` ; aucun `left`/`right`/`ml-`/`mr-` (lint existant)
- [X] T043 `cd api && ./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright mobile et desktop ; tout au vert
- [X] T044 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff de la branche ; corriger les points bloquants et relancer ; noter le résultat dans `docs/` comme pour les SPEC précédentes
- [X] T045 Cocher les tâches, compléter le compte rendu (hypothèses, `[À CONFIRMER]`, écran « Qui sommes-nous » sans planche), ouvrir la PR `gh pr create` (ne pas fusionner)

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP). US2, US3, US5 dépendent de l'assemblage (T010) ; US4 aussi. US6 est indépendante de US7 sauf pour l'image et le nom (SPEC 002 et 004, déjà livrées). US7 (T027 à T036) peut démarrer en parallèle côté API dès la Phase 1 ; son bloc de site (T035) dépend de T010.
- Phase 10 dépend de T010 et des résolveurs de US7 (T034).
- Phase 11 en dernier.

## Parallel opportunities

- Phase 1 : T002, T003, T004 ensemble.
- US1 : T007 et T008 ensemble ; US2 : T014 pendant T015.
- US7 : API (T027 à T031) en parallèle de la page d'administration (T032, T033) une fois le contrat figé ; T034 en parallèle de T032.

## Implementation strategy

1. MVP = Phases 1 à 3 : la page est assemblée, navigable, en cache, sans ressource tierce.
2. Puis US2 (langue), US3 (dons), US5 (contact) : le parcours principal du visiteur.
3. Puis US4 (vérification), US6 (partage, référencement), US7 (À propos), la résilience, et la finition.
4. Commits par tâche ou groupe cohérent, en Conventional Commits avec la portée `008`.

## Revues avant fusion (T044)

- **revue-spec** : FR-001 à FR-018 couverts, aucun bloquant. Corrigé : contrat (422 et non 400), US7-4 (huit missions au plus), noms des tâches T017 et T020. Ajouté : tests de la redirection de `/` (E2E) et de la page de maintenance en 503 (`home.spec.ts`). Compromis laissé à confirmer : `stale-while-revalidate=600` (research R-06).
- **revue-securite** : aucun bloquant ni important. Corrigé : refus immédiat de plus de huit missions, dernier contenu connu limité aux pannes (réseau, 5xx).
- **revue-a11y-rtl** : aucun bloquant. Corrigé : focus au premier lien à l'ouverture du menu, navigation visible sans JavaScript (`<noscript>`), bannière d'aperçu après le lien d'évitement, `scroll-padding-top`. Trouvé en plus par axe dans le navigateur : contraste de « Qui sommes-nous » (blanc plein sur le bleu). Reste à confirmer à la main : barre d'enregistrement fixe de l'écran « Qui sommes-nous » au clavier sur téléphone (WCAG 2.4.11).

## Résultats (2026-10-12)

- `./mvnw verify` : 659 tests, Modulith compris.
- `npm run build` et `npm test` : site 166, backoffice 287, ui 122.
- Lighthouse (mobile 4G lente / desktop) : mobile performance 98, accessibilité 100, SEO 100, LCP 1,5 s ; desktop performance 100, LCP 0,3 s.
- E2E Playwright (mobile et desktop) : site, À propos, largeurs 360-1920 px, bureau, accroche, constat, actions, médias passent. Échecs connus **antérieurs à cette spec** : `settings.spec.ts` (le champ Masrvi n'est pas groupé après enregistrement, spec 017) et `board.spec.ts` en mobile (le bouton « Supprimer définitivement » du formulaire partenaire est recouvert pendant le défilement, spec 007).
