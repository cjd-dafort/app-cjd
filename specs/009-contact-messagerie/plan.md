# Implementation Plan: Formulaire de contact et messagerie

**Branch**: `009-contact-messagerie` | **Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-contact-messagerie/spec.md`

## Summary

Un visiteur écrit au club depuis la section « Contact » (emplacement `#contact-form` réservé par la SPEC 008) ; le message
est enregistré, une copie part par e-mail à l'adresse des paramètres, et l'équipe le traite dans le backoffice (liste,
détail, réponse WhatsApp ou e-mail, statut Nouveau / Lu / Traité, note interne, recherche, export CSV, suppression).
Côté API : le module `messages` (tables `message`, migration `V009__messages.sql`) avec l'envoi public
`POST /api/public/messages` (anti-spam : champ piège + 3 envois par IP et par heure glissante), l'administration
`/api/admin/messages`, l'envoi asynchrone de la copie avec trois nouveaux essais, la purge quotidienne (traités depuis
plus de 12 mois) et le compteur de non-lus `GET /api/admin/counters` (partagé avec le tableau de bord, SPEC 011).
Côté front : composant `contact-form` du site (hydratation différée, repli sans JavaScript par envoi classique) et écran
« Messages » du backoffice (liste + détail, maître-détail en desktop). Aucune dépendance ajoutée. Décisions :
[research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (site SSR + admin)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation, Modulith, Mail, Flyway) ; Bucket4j
déjà présent mais **non utilisé ici** (R-04 : fenêtre glissante exacte) ; Angular Reactive Forms typés, Tailwind CSS 4,
Transloco ; composants `ui` existants (`counted-field`, `badge`, `avatar`, `icon`, `segmented-tabs`). **Aucune dépendance
ajoutée.**

**Storage**: PostgreSQL 18 — table `message` ; migration `V009__messages.sql`

**Testing**: JUnit 5, AssertJ, Testcontainers (+ Mailpit/GreenMail non requis : `JavaMailSender` simulé), Spring Modulith
verify ; Vitest ; Playwright mobile **et** desktop, FR et AR ; axe-core ; Lighthouse CI

**Target Platform**: Linux VPS, Docker Compose, Caddy ; SMTP du VPS (ADR-0004)

**Project Type**: web — monorepo `api/` + `web/` (`site`, `admin`, `ui`)

**Performance Goals**: `POST /api/public/messages` < 300 ms (hors e-mail, asynchrone) ; liste des messages < 100 ms pour
10 000 lignes ; copie e-mail reçue < 2 min dans 95 % des cas ; formulaire hydraté sans dégrader le LCP de `/fr` et `/ar`
(< 2,5 s, accessibilité ≥ 95)

**Constraints**: aucun cookie et aucune requête tierce depuis le formulaire ; texte brut partout ; WCAG 2.2 AA ;
propriétés CSS logiques ; aucun texte en dur dans `site` ; aucun défilement horizontal 360-1920 px ; fonctionne sans
JavaScript ; IP jamais stockée avec le message

**Scale/Scope**: ~5 000 visites/mois → quelques dizaines de messages par mois ; 2 écrans d'administration (liste, détail)
× 2 formats ; 1 composant de site ; 7 routes (1 publique, 6 d'administration, 1 compteur)

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Clés `contactForm.*` dans `fr.json` et `ar.json` (libellés, erreurs, mention, « Merci », échec) ; profils traduits ; champ « Contact » en `dir="ltr"` dans la page arabe. Le backoffice, les e-mails et les formules d'accueil de réponse suivent la langue du message. |
| II. Mobile et desktop à égalité | ✅ | Planches `Main`/`Desktop`/`Mobile-AR`/`Desktop-AR`, `BO-Mobile-Messages`/`BO-Mobile-Message`/`BO-PC-Messages` relues ; écrans livrés, testés (E2E mobile **et** desktop) ensemble. |
| III. Sobre en données | ✅ | Formulaire en `@defer (hydrate on interaction)` ; aucun octet de bibliothèque ; HTML rendu côté serveur. |
| IV. Accessible | ✅ | `label` + `aria-describedby` + `aria-invalid` ; résumé d'erreurs et focus sur le premier champ fautif ; `aria-live` pour « Envoi… », « Merci », échec ; champ piège `aria-hidden` + `tabindex=-1` ; cibles ≥ 44 px. |
| V. Rien d'inventé | ✅ | Délai de réponse : repère `[DÉLAI À CONFIRMER]` ; conservation 12 mois = hypothèse documentée ; aucune donnée d'exemple de la maquette en base ni dans les dictionnaires. |
| VI. Le bureau garde la main | ✅ | Messages hors publication (aucun contenu public) ; actions tracées au journal sans contenu. |
| VII. Sécurité par défaut | ✅ | Public sans cookie ni CSRF (seul `/api/public/messages` est exempté, déjà configuré) ; 401/403 testés sur chaque route d'administration ; suppression et export ADMIN ; limitation de débit ; champ piège ; texte brut, caractères de contrôle et bidi refusés ; neutralisation des formules CSV ; données minimisées (R-05). |
| VIII. Simple à exploiter | ✅ | Pas de nouveau service ni de variable obligatoire ; SMTP déjà configuré ; planifications en processus (instance unique). |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans `quickstart.md`. |
| X. Fidèle aux maquettes | ✅ | Écarts listés en R-10. |
| Composants répétés | ✅ | Pastille de profil, avatar à initiales, compteur de caractères : `ui` (`badge`, `avatar`, `counted-field`) ; vérifier `ui/src/public-api.ts` à l'implémentation ; un éventuel motif « liste maître-détail » n'apparaît qu'ici (pas de composant). |
| Identifiants anglais | ✅ | Glossaire complété (R-02, `READ`, profils) avant le code. |
| Migrations | ✅ | Nouvelle `V009__messages.sql` ; aucune migration modifiée. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation

```text
specs/009-contact-messagerie/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/messages-api.yaml
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
api/src/main/java/mr/cjd/site/messages/
├── api/     MessagesApi (unreadCount ; lu par le tableau de bord)
├── domain/  Message, MessageStatus, ContactType, Profile, MessageService, MessageValidation, SubmissionLimiter (port),
│            MessageReceived (événement), MessageCopyService (essais), MessagePurge
├── infra/   MessageRepository, SlidingWindowLimiter, MessageMailer, MessageCsvWriter, MessageAuthorizations,
│            MessageJobs (@Scheduled : relances, purge)
└── web/     PublicMessageController, MessageAdminController, dto/ (MessageInput, MessageView, MessageSummary,
             MessageList, NoteInput)
api/src/main/java/mr/cjd/site/dashboard/web/CountersController (GET /api/admin/counters : unreadMessages ; SPEC 011 l'étend)
api/src/main/resources/db/migration/V009__messages.sql ; application.yml (cjd.messages.*)
api/src/test/java/mr/cjd/site/messages/Message*Tests.java ; MigrationV009Tests

web/projects/site/src/app/components/contact-form/   contact-form (+ spec), contact-form.service
web/projects/site/src/app/components/contact/        + <cjd-contact-form> dans #contact-form
web/projects/site/src/i18n/fr.json, ar.json          + clés contactForm.*
web/projects/admin/src/app/pages/messages/           messages-page (liste + détail), message-detail, messages.service, models (+ specs)
web/projects/admin/src/app/app.routes.ts             + messages, messages/:id
web/projects/admin/src/app/layout/navigation.ts      messages : delivered true ; badge du compteur
web/e2e/messages.spec.ts                             parcours P1 mobile + desktop, FR + AR
docs/glossary.md                                     + READ, profils, copie e-mail
```

**Structure Decision** : le module `messages` existe déjà (package-info) ; le compteur est exposé par un contrôleur minimal
dans `dashboard` (SPEC 011 le complétera) pour que l'onglet « Messages » ait son badge dès maintenant.

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Formulaire, écran « Merci », échec, mention d'information | Intégralement | — |
| Enregistrement, copie e-mail, relances, purge | Intégralement | — |
| Liste, détail, réponse, statuts, note, recherche, filtres, export, suppression | Intégralement | — |
| Compteur de non-lus pour l'onglet | Intégralement | SPEC 011 l'affiche sur le tableau de bord |
| Délai de réponse annoncé | Repère `[DÉLAI À CONFIRMER]` | Le bureau fournit la phrase |

## Dépendances à valider

Aucune.

## Écarts assumés à l'implémentation

- **Pas de `@defer (hydrate on interaction)`** (R-12) : le formulaire est petit (aucune dépendance) et doit réagir dès le
  premier geste (focus, compteur, erreurs) ; il s'hydrate avec la page. Lighthouse (T034) vérifie que le LCP ne bouge pas.
- **Compteur de caractères propre au site** plutôt que `ui-counted-field` : celui-ci contient un texte français fixe
  (« Caractères : ») inadmissible sur la page arabe, et affiche toujours le compteur ; le formulaire public a ses
  libellés dans `fr.json` / `ar.json`.
- **Pas de résumé d'erreurs** : l'erreur est sous chaque champ et le focus va au premier champ fautif (US1.2) ; le résumé
  `role="alert"` du plan n'ajoutait rien et doublait les annonces des lecteurs d'écran. Seul l'échec d'envoi est une alerte.
- **Saisie invalide = 422** (convention du projet : `AboutValidation`), et non 400 comme l'indiquait le premier contrat.
- **Repli sans JavaScript dégradé** (R-01) : en cas de saisie invalide, le visiteur est ramené au formulaire avec un message
  général d'échec et le lien WhatsApp, sans le détail du champ ni son texte ; l'envoi valide est complet. Les contrôles
  d'attributs HTML étant désactivés (`novalidate`), seul le serveur valide dans ce mode.
- **Limite par IP silencieuse** (spec, cas limites) : conservée telle quelle. Risque à connaître du bureau : les opérateurs
  mobiles partagent une même adresse publique entre de nombreux abonnés (CGNAT) ; un seuil trop bas peut faire perdre un
  message légitime sans que le visiteur le sache. Seuil : 3 par heure et par IP (/64 en IPv6), plafond global de 100 par
  heure ; à relever si le journal du serveur montre des refus. Le journal ne contient ni contenu ni adresse complète.
- **Rôle trésorier** : il n'existe pas encore en base (SPEC 013) ; `MessageAuthorizations` n'ouvre qu'à ADMIN et EDITOR,
  donc il sera refusé sans changement ; le test 403 « trésorier » sera ajouté avec le rôle.
- **UUID** : `UUID.randomUUID()` comme les autres modules (la consigne UUID v7 de `api/CLAUDE.md` n'est pas appliquée ailleurs).

## Complexity Tracking

Aucune violation. Écart assumé par rapport à `plan-input.md` : e-mail en texte + HTML construit en Java (comme
`AuthEmailSender`) plutôt que Thymeleaf, pour ne pas ajouter une dépendance pour deux modèles (R-06) ; `@Async` remplacé
par un envoi après validation de la transaction et une table de relances (R-06).
