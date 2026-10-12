---
description: "Tâches de la SPEC 009 — Formulaire de contact et messagerie"
---

# Tasks: Formulaire de contact et messagerie

**Input**: documents de `/specs/009-contact-messagerie/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/messages-api.yaml, quickstart.md

**Prerequisites**: SPEC 001 (rôles, `CurrentUser`), 002 (`SettingsApi.messagesRecipient()`, paramètres publics), 008 (section « Contact », emplacement `#contact-form`), 016/017/019 (coque du backoffice, `bo-confirm-dialog`, `bo-form-dialog`, helpers E2E, `SecurityCustomization`, `InputNormalizer`, `ui-counted-field`, `ui-badge`, `ui-avatar`)

**Tests**: INCLUS (principe IX) ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) livre l'envoi et l'enregistrement ; US2 et US3 complètent le parcours P1 ; US4 et US5 sont P2.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `site/` = `api/src/main/java/mr/cjd/site/`, `test/` = `api/src/test/java/mr/cjd/site/`, `admin/` = `web/projects/admin/src/app/`, `site-web/` = `web/projects/site/src/`, `ui/` = `web/projects/ui/src/lib/`
- Environnement : JDK 25 (`~/.sdkman/candidates/java/25-tem`) et Node 22.23.1 (`~/.nvm/versions/node/v22.23.1/bin`) en tête du `PATH`.

## Phase 1: Setup

- [X] T001 `docs/glossary.md` : ajouter `READ` (Lu), `PENDING` / `SENT` / `FAILED` / `SKIPPED` (copie e-mail), `PARENT_OR_STUDENT`, `FUTURE_VOLUNTEER`, `DONOR`, `NGO_OR_FUNDER`, `COMPANY`, `PUBLIC_INSTITUTION` (profils), `EMAIL` / `PHONE` (R-02) avant tout code
- [X] T002 [P] `api/src/main/resources/application.yml` : propriétés `cjd.messages.duplicate-window: 10m`, `cjd.messages.retention-months: 12`, `cjd.messages.rate-max: 3`, `cjd.messages.rate-window: 1h`, `cjd.messages.rate-entries-max: 10000`, `cjd.messages.copy-retries: 1m,5m,15m` ; aucune variable d'environnement nouvelle
- [X] T003 [P] Dictionnaires `site-web/i18n/fr.json` et `ar.json` : squelette `contactForm.*` (titre, libellés `name`, `contact`, `profile`, `text`, options des six profils, bouton, « Envoi… », « Merci, votre message est envoyé », délai `[DÉLAI À CONFIRMER]`, erreurs par champ, échec avec WhatsApp, mention d'information, compteur) ; le test d'égalité des clés FR/AR (`i18n.spec.ts`) doit rester vert

## Phase 2: Foundational

**But** : table, entité et règles de validation communes à toutes les stories.

- [X] T004 `api/src/main/resources/db/migration/V009__messages.sql` : table `message` exactement selon `data-model.md` (`name varchar(80)` ≥ 2, `contact varchar(254)`, `contact_type IN ('EMAIL','PHONE')`, `profile` parmi les six valeurs, `text varchar(2000)` ≥ 10, `language IN ('FR','AR')`, `status IN ('NEW','READ','HANDLED')` défaut `NEW`, `internal_note varchar(2000)`, `note_updated_by/at`, `received_at`, `read_at`, `handled_by/at`, `copy_status`, `copy_attempts smallint 0..4`, `copy_next_attempt_at`, `search_text varchar(2100)`), contraintes de cohérence `HANDLED ⇔ handled_at`, `PENDING ⇔ copy_next_attempt_at`, quatre index ; aucune ligne insérée ; `test/messages/MigrationV009Tests.java` (rejouée sur base vide, contraintes refusent les valeurs hors liste)
- [X] T005 [P] `site/messages/domain/` : enums `MessageStatus`, `ContactType`, `Profile`, `CopyStatus` ; entité `Message` (JPA, `ddl-auto: validate`) et `site/messages/infra/MessageRepository`
- [X] T006 [P] `site/messages/domain/MessageValidation` : nom 2 à 80 caractères, contact (R-03 : e-mail valide en minuscules ≤ 254, ou téléphone normalisé `+222XXXXXXXX` / `+` 8 à 15 chiffres, `00` → `+`), profil, texte 10 à 2 000, langue, passage par `InputNormalizer` (NFC, espaces, caractères de contrôle et bidi refusés, champ d'espaces seuls = vide), calcul de `search_text` (R-09) ; `test/messages/domain/MessageValidationTests`
- [X] T007 `site/messages/web/dto/` : `MessageInput`, `MessageSummary`, `MessageList`, `MessageView`, `MessagePatch` conformes à `contracts/messages-api.yaml`

## Phase 3: US1 — Envoyer un message depuis le site (P1) 🎯 MVP

**Test indépendant** : remplir le formulaire sur `/ar`, envoyer ; le message est enregistré (SC-001).

- [X] T008 [US1] port `site/messages/domain/SubmissionLimiter` et implémentation `site/messages/infra/SlidingWindowLimiter` (R-04 : par IP, file d'horodatages, 3 par heure glissante, table bornée à 10 000 entrées avec éviction LRU, tout envoi qui arrive compte, un refus n'ajoute pas d'horodatage, horloge injectée) + `test/messages/SlidingWindowLimiterTests`
- [X] T009 [US1] `site/messages/domain/MessageService.receive(...)` : valide, enregistre (`NEW`, `received_at` de l'horloge, `copy_status = PENDING` ou `SKIPPED` sans adresse de réception via `SettingsApi.messagesRecipient()`), publie `MessageReceived` (id seulement) ; champ piège rempli ou limite atteinte → ne rien enregistrer et journaliser `WARN` sans contenu, IP tronquée /24 ou /48 (R-04, R-05) ; doublon (même contact et même texte depuis moins de 10 minutes) → succès sans enregistrement (R-04 bis) ; `test/messages/MessageReceiveTests` (dont le doublon)
- [X] T010 [US1] `site/messages/web/PublicMessageController` : `POST /api/public/messages` en `application/json` (201 `{received:true}`, 400 `ProblemDetail` avec `errors[]` par champ) et en `application/x-www-form-urlencoded` (303 vers `{cjd.site-url}/{fr|ar}?contact=sent|error#contact-form`, langue bornée à `fr`/`ar`, jamais une URL du client — R-01) ; aucune session, aucun `Set-Cookie` ; refus anti-spam = même réponse que le succès ; `test/messages/PublicMessageIntegrationTest`, `PublicMessageSpamTests`, `PublicMessageFormPostTests`, `PublicMessageNoCookieTests`, `MessageLogTests` (aucun contenu dans les journaux)
- [X] T011 [P] [US1] `site-web/app/components/contact-form/contact-form.service.ts` : `send(input)` en JSON vers l'API (`api-base` existant), classification succès / erreur de champ / échec réseau ; + spec
- [X] T012 [US1] `site-web/app/components/contact-form/contact-form.ts` (R-12) : formulaire réactif typé, `<form method="post" action>` rendu côté serveur (repli sans JavaScript), `@defer (hydrate on interaction)`, champs `label` + `aria-describedby` + `aria-invalid`, `ui-counted-field` (2 000), erreurs sous le champ au `blur` et à l'envoi, résumé `role="alert"`, focus sur le premier champ en erreur, état « Envoi… » (`aria-busy`, bouton désactivé, un seul envoi à la fois), écran « Merci » (focus sur son titre, `aria-live`), échec avec texte conservé et lien WhatsApp (masqué sans téléphone), champ piège `website` hors flux (`aria-hidden`, `tabindex=-1`, `autocomplete=off`), lecture de `?contact=sent|error` au démarrage, contact en `dir="ltr"`, propriétés CSS logiques, cibles ≥ 44 px ; + spec (états, erreurs, échec, axe FR et AR)
- [X] T013 [US1] `site-web/app/components/contact/contact.ts` : afficher `<cjd-contact-form>` dans `#contact-form` (retirer le commentaire d'emplacement réservé), passer les paramètres (téléphone WhatsApp) ; adapter `contact.spec.ts`
- [X] T014 [US1] Compléter `fr.json` et `ar.json` (T003) avec les textes définitifs, **sans inventer** de délai (`[DÉLAI À CONFIRMER]`) ; la traduction arabe est signalée à relire par le bureau dans le compte rendu
- [X] T015 [US1] `web/e2e/messages.spec.ts` (partie visiteur, mobile **et** desktop, FR et AR) : envoi valide (Merci), erreurs et focus, échec réseau (API coupée par `route.abort`), repli sans JavaScript (contexte `javaScriptEnabled: false`), aucun cookie déposé ; ajouter `/fr#contact` et `/ar#contact` aux largeurs 360-1920 px de `widths.spec.ts`

## Phase 4: US3 — Copie par e-mail (P1)

**Test indépendant** : envoyer un message ; une copie arrive (Mailpit) avec lien backoffice et lien WhatsApp (SC-002, SC-003).

- [X] T016 [US3] `site/messages/infra/MessageMailer` (R-06) : texte + HTML construits en Java (`HtmlUtils`, sans Thymeleaf), objet « Nouveau message de {nom} ({profil}) » sans saut de ligne, corps : profil, nom, contact, langue, date, texte, lien `{cjd.admin-url}/messages/{id}`, lien WhatsApp `https://wa.me/{numéro sans +}?text=` encodé si contact téléphone, `Reply-To` = visiteur si e-mail ; `From` = `cjd.sender` ; `test/messages/MessageMailerTests`
- [X] T017 [US3] `site/messages/domain/MessageCopyService` + écouteur `@TransactionalEventListener(AFTER_COMMIT)` sur un exécuteur dédié : envoi, `SENT` ; échec → `copy_attempts++`, `copy_next_attempt_at` +1 min, +5 min, +15 min, puis `FAILED` à `copy_attempts = 4` ; l'enregistrement du message n'est jamais annulé ; `site/messages/infra/MessageJobs` : `@Scheduled(fixedDelay = 60s)` reprend les `PENDING` échus (reprise après redémarrage) ; `test/messages/MessageCopyRetryTests` (3 relances, FAILED, SKIPPED, reprise)
- [X] T018 [P] [US3] E2E : copie reçue dans Mailpit avec le lien d'administration (API Mailpit), ajouté à `web/e2e/messages.spec.ts`

## Phase 5: US2 — Traiter les messages (P1)

**Test indépendant** : un message envoyé apparaît « Nouveau » en tête de liste ; l'ouvrir le passe à « Lu » ; « Traité » le sort des « Non lus ».

- [X] T019 [US2] `site/messages/domain/MessageService` : `list(status, q, page, size)` (tri `received_at DESC`, `size` ≤ 50, effectifs `counts`, `recipient`, `recipientConfigured`, `copyFailures`), `open(id, actor)` (`NEW` → `READ`, `read_at`), `patch(id, handled, note, actor)` (R-14 : dernière écriture gagne, `note_updated_by/at`, `handled_by/at` écrasés seulement si le statut change réellement, annulation → `READ` et `handled_* = null`, note ≤ 2 000 et normalisée), `unreadCount()` ; événements `ActivityPerformed` sans contenu (statut, note, suppression) ; `test/messages/MessageStatusTests`, `MessageNoteTests`, `MessageQueryTests` (recherche sans accents, filtre, pagination, effectifs)
- [X] T020 [US2] `site/messages/api/MessagesApi.unreadCount()` + `site/dashboard/web/CountersController` : `GET /api/admin/counters` → `{ unreadMessages }` (tout compte connecté ; `unreadMessages` n'est renseigné que pour ADMIN et EDITOR, absent pour le trésorier ; SPEC 011 l'étendra) + `test/dashboard/CountersTests` (401 sans session, 200 éditeur avec le nombre, 200 trésorier sans `unreadMessages`) et test de contrat
- [X] T021 [US2] `site/messages/web/MessageAdminController` (`GET /api/admin/messages`, `GET|PATCH /api/admin/messages/{id}`) et `site/messages/infra/MessageAuthorizations` (`SecurityCustomization` : ADMIN et EDITOR sur `/api/admin/messages/**`, trésorier refusé ; `@PreAuthorize` en défense en profondeur) ; `test/messages/MessageAuthorizationTests` (401 sans session sur **chaque** route, 403 trésorier) et `MessageContractTests` (conformité à `contracts/messages-api.yaml`)
- [X] T022 [P] [US2] `admin/pages/messages/messages.models.ts` et `messages.service.ts` (+ spec) : liste, détail, `patch`, `delete`, `export`, `counters` ; libellés français des six profils et des statuts ; états de chargement et d'erreur
- [X] T023 [P] [US2] `admin/pages/messages/reply-links.ts` (R-11) : `whatsappLink(message, associationName)` et `mailtoLink(message, associationName)`, formule d'accueil FR ou AR selon la langue du message, numéro sans `+` ; + `reply-links.spec.ts`
- [X] T024 [US2] `admin/pages/messages/messages-page.ts|html` : liste (pastille bleue et nom en gras pour « Nouveau », pastilles de profil et « Traité », aperçu sur 2 lignes, date relative formatée par `Intl`), filtres `aria-pressed` « Tous / Non lus / Traités » avec effectifs, bandeau de l'adresse de réception ou avertissement FR-017, état vide, pagination ; mobile : liste puis détail (retour) ; desktop (≥ 1024 px, `matchMedia`) : liste 400 px + détail côte à côte, message sélectionné en évidence (`aria-current`) ; propriétés CSS logiques ; maquettes `BO-Mobile-Messages` et `BO-PC-Messages` ; + spec
- [X] T025 [US2] `admin/pages/messages/message-detail.ts|html` : avatar à initiales (`ui-avatar`), nom, profil, date et heure, langue du site, contact (`dir="ltr"`), texte brut (retours à la ligne conservés), un bouton « Répondre sur WhatsApp » (+ « Appeler » en mobile) ou « Répondre par e-mail » selon le type de contact, « Marquer comme traité » / « Traité · annuler » (`aria-pressed`, pied fixe en mobile), note interne avec bouton « Enregistrer » et « modifiée par … le … » (écart R-10), indication « copie e-mail non envoyée » si `FAILED`/`SKIPPED`, message supprimé ailleurs → « n'existe plus » ; maquettes `BO-Mobile-Message` et `BO-PC-Messages` ; + spec
- [X] T026 [US2] `admin/app.routes.ts` : routes `messages` et `messages/:id` (ADMIN et EDITOR ; l'API reste l'autorité) ; `admin/layout/navigation.ts` : `messages` → `delivered: true` ; `navigation.service.ts` : badge de l'onglet lu depuis `GET /api/admin/counters` (à chaque navigation et toutes les 60 s) ; adapter `navigation.service.spec.ts` et `bo-sidebar.spec.ts`
- [X] T027 [US2] `web/e2e/messages.spec.ts` (partie équipe, mobile **et** desktop) : message en tête et « Nouveau », ouverture → Lu et compteur −1, traiter puis annuler, note, liens de réponse WhatsApp et e-mail, éditeur et administrateur ; ajouter `/messages` aux largeurs de `widths.spec.ts`

## Phase 6: US4 — Filtrer, rechercher et exporter (P2)

**Test indépendant** : filtrer « Non lus » puis « Traités » ; un administrateur télécharge un CSV lisible dans Excel.

- [X] T028 [US4] `site/messages/infra/MessageCsvWriter` (R-08 : flux, BOM UTF-8, `;`, CRLF, citation RFC 4180, neutralisation `=`/`+`/`-`/`@`/tabulation/retour chariot par une apostrophe, sans note interne) + `GET /api/admin/messages/export.csv?status=&q=` (ADMIN seulement, nom `messages-AAAA-MM-JJ.csv`, export journalisé : acteur, filtre, nombre de lignes) ; règle d'autorisation ADMIN dans `MessageAuthorizations` ; `test/messages/MessageCsvTests` (BOM, séparateur, accents et arabe, formule neutralisée, filtre, sans note) et cas 401/403 éditeur dans `MessageAuthorizationTests`
- [X] T029 [US4] `admin/pages/messages/messages-page` : champ de recherche (`aria-label`, délai de saisie), bouton « Export CSV » visible aux administrateurs seulement (téléchargement avec le filtre courant) ; spec ; E2E : filtre, recherche, export (administrateur oui, éditeur non)

## Phase 7: US5 — Supprimer et purger (P2)

**Test indépendant** : un administrateur supprime après confirmation ; un message traité depuis plus de 12 mois est purgé, jamais un non traité.

- [X] T030 [US5] `MessageService.delete(id, actor)` + `DELETE /api/admin/messages/{id}` (ADMIN, 204 ; 404 si absent) ; règle ADMIN dans `MessageAuthorizations` ; événement d'activité sans contenu ; tests (403 éditeur, 401 sans session)
- [X] T031 [US5] `site/messages/domain/MessagePurge` + `MessageJobs` : `@Scheduled(cron = "0 30 3 * * *", zone = "Africa/Nouakchott")` supprime les `HANDLED` dont `handled_at` a plus de `cjd.messages.retention-months` mois, événement système avec le nombre de lignes ; `test/messages/MessagePurgeTests` (11 mois épargné, 13 mois supprimé, non traités épargnés, traitement annulé → repart de zéro)
- [X] T032 [US5] `admin/pages/messages/message-detail` : bouton « Supprimer » (administrateurs seulement) avec `bo-confirm-dialog` ; spec ; E2E : confirmation, annulation, éditeur sans bouton

## Phase 8: Polish & cross-cutting

- [X] T033 [P] axe-core sur `/fr#contact` et `/ar#contact` (formulaire, erreurs, « Merci », échec) et sur `/messages`, liste et détail, mobile et desktop (SC-005) ; aucun `left`/`right`/`ml-`/`mr-` ; aucun texte en dur dans `site-web/app/components/contact-form`
- [X] T034 [P] Lighthouse en intégration continue (`/fr` et `/ar`, mobile 4G lente et desktop) : LCP < 2,5 s, accessibilité ≥ 95 avec le formulaire hydraté à l'interaction (constitution III)
- [X] T035 `cd api && ./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright mobile et desktop ; tout au vert ; corriger jusqu'au vert
- [X] T036 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff de la branche ; corriger les points bloquants et relancer ; noter le résultat dans ce fichier comme pour les SPEC précédentes
- [X] T037 Cocher les tâches, compléter le compte rendu (hypothèses : conservation 12 mois, délai `[DÉLAI À CONFIRMER]`, formule arabe à relire, repli sans JavaScript sans détail de champ), ouvrir la PR `gh pr create` (ne pas fusionner)

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP).
- US3 (copie e-mail) dépend de T009 (événement `MessageReceived`) ; US2 dépend de T005 à T009 pour avoir des messages ; US2 et US3 sont indépendantes entre elles.
- US4 dépend de T019 (requête et filtres) et T024 (écran) ; US5 de T021 et T025.
- Phase 8 en dernier.

## Parallel opportunities

- Phase 1 : T002, T003 ensemble ; Phase 2 : T005 et T006 ensemble.
- US1 : API (T008 à T010) en parallèle du front du site (T011, T012) une fois le contrat figé.
- US2 : T022 et T023 ensemble ; l'API (T019 à T021) en parallèle de l'écran (T024, T025) une fois le contrat figé.
- US3 (T016, T017) en parallèle de US2.

## Implementation strategy

1. MVP = Phases 1 à 3 : le visiteur envoie, le message est enregistré, protégé du spam.
2. Puis US3 (copie e-mail) et US2 (traitement) : le parcours P1 complet.
3. Puis US4 (recherche, export) et US5 (suppression, purge), puis la finition.
4. Commits par tâche ou groupe cohérent, en Conventional Commits avec la portée `009`.

## Revues avant fusion (T036)

- **revue-spec** : aucun écart de comportement bloquant. Corrigé : glossaire (`READ`, copie e-mail, profils, types de contact), E2E sans JavaScript et sans cookie, note sur le repli dégradé, `inputmode`.
- **revue-securite** : aucun bloquant. Corrigé : clé IPv6 en /64 et plafond global de 100 envois par heure, adresse e-mail restreinte (liste d'adresses et paramètres de `mailto:` impossibles) et contact encodé dans `mailto:`, corps limité à 16 Ko (Caddy et formulaire Tomcat). Conservé tel que la spec le demande : refus silencieux au-delà de la limite (risque du partage d'adresse IP expliqué dans plan.md).
- **revue-a11y-rtl** : aucun bloquant. Corrigé : `dir="auto"` sur les textes des visiteurs, plus de `aria-pressed` avec un libellé qui change, `aria-required` et `novalidate`, `dir="auto"` du champ contact, `aria-disabled` pendant l'envoi.

## Résultats (2026-10-12)

- `./mvnw verify` : 729 tests, Modulith compris (un test de la SPEC 006, `ActionOrderTests`, a échoué une fois par délai d'attente de Mailpit et passe à la relance).
- `npm run build` et `npm test` : site 191, backoffice 330, ui 122.
- Lighthouse (mobile 4G lente / desktop) : LCP 0,3 à 0,5 s, performance 100, accessibilité 100 sur `/fr` et `/ar`.
- E2E Playwright (mobile et desktop) : messagerie 12 parcours verts (axe, aucun cookie, sans JavaScript) ; suite complète 110 verts. Échecs **antérieurs à cette spec** : `settings.spec` (champ Masrvi, connu depuis la SPEC 008) et `board.spec` en mobile (le bouton « Enregistrer » du formulaire des partenaires, SPEC 007, recouvre « Supprimer »).
