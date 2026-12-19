---
description: "Tâches — SPEC 001.1 Mot de passe oublié"
---

# Tasks: Mot de passe oublié (SPEC 001.1)

**Input** : `specs/001.1-mot-de-passe-oublie/` (spec.md, plan.md, research.md, data-model.md, contracts/auth-api-delta.md, quickstart.md)
**Prérequis** : SPEC 001 livrée (lien à usage unique, `PUT /api/auth/me/password`). Aucune migration, aucune dépendance, aucune route REST nouvelle.
**Tests** : un test par scénario d'acceptation et par cas limite (constitution IX) ; E2E Playwright en mobile (390 px) ET desktop (1440 px).
**Format** : `[ID] [P?] [Story] Description` ; `[P]` = fichiers différents, sans dépendance ; chemins relatifs à la racine du dépôt.
**Identifiants en anglais** ; textes, commentaires et commits en français. Routes : `/admin/forgot-password`, `/admin/new-password`.

## Phase 1 : Setup

- [x] T001 Ajouter au glossaire (`docs/glossary.md`) les termes « mot de passe oublié » (`forgot-password`), « nouveau mot de passe » (`new-password`), « solidité » (`strength`), une seule traduction FR/AR par terme.
- [x] T002 [P] Récupérer dans la maquette (artifact YFL9PSt9dtQCKgJ1QmHkz4, planches `BO-Mobile-MotDePasse` et `BO-PC-MotDePasse`) les textes FR/AR, l'e-mail et les 4 niveaux de solidité ; noter en `[À CONFIRMER]` tout texte absent, dans `specs/001.1-mot-de-passe-oublie/research.md` (section R7).

---

## Phase 2 : Foundational (bloque l'US1)

- [x] T003 [P] Créer le composant réutilisable `web/projects/ui/src/lib/password-strength/` (`password-strength.ts`, `.html`, `.spec.ts`) : 4 niveaux calculés localement (longueur + classes de caractères), texte + `role="status"`, jamais bloquant (FR-002, R2) ; l'exporter dans `web/projects/ui/src/public-api.ts`. Test Vitest des 4 niveaux et de l'absence de blocage.
- [x] T004 [P] (sans objet : `admin` n'a aucun dictionnaire, écrans en français seulement, voir research R7) Ajouter les clés Transloco `forgotPassword.*`, `newPassword.*`, `linkExpired.*`, `strength.*` dans `web/projects/admin/src/assets/i18n/fr.json` et `ar.json` (même ensemble de clés ; hook i18n-keys).
- [x] T005 Déclarer les routes `forgot-password` (publique) et `new-password` (session requise ; route et redirection de `/password` portées uniquement ici) dans `web/projects/admin/src/app/app.routes.ts` ; l'ancienne route `/password` redirige vers `/new-password`.

**Checkpoint** : composant, clés et routes prêts.

---

## Phase 3 : User Story 1 : Retrouver l'accès sans aide (P1) MVP

**Objectif** : demande de lien, ouverture, nouveau mot de passe, tableau de bord.
**Test indépendant** : quickstart.md, parcours 1 à 6.

### Tests (écrire d'abord, doivent échouer)

- [x] T006 [P] [US1] API, scénario 1 + FR-001/SC-002 : dans `api/src/test/java/mr/cjd/site/auth/ForgotPasswordTests.java`, `POST /api/auth/link` `reason=PASSWORD_RESET` renvoie le même 202 (corps identique) pour une adresse connue et inconnue.
- [x] T007 [P] [US1] API, cas limites : même fichier ; adresse avec majuscules/espaces normalisée (`lower(btrim)`) ; compte `DISABLED` ou `INVITED` : 202 neutre et aucun jeton ni e-mail ; plus de 3 demandes en 15 min pour une adresse : 202 neutre, aucun e-mail de plus ; limite par IP : 429 (exception acceptée, FR-005, R5).
- [x] T008 [P] [US1] API, scénario 2 + FR-004/SC-003 : même fichier ; ouverture du lien dans les 15 min : 200 `destination=PASSWORD` + session ; lien déjà utilisé, expiré ou remplacé par un plus récent : erreur `410` (code du code existant `LinkConsumptionService`).
- [x] T009 [P] [US1] API, scénario 3 + FR-003/SC-004 : même fichier ; `PUT /api/auth/me/password` : 204, sessions autres que l'actuelle fermées, autres sessions fermées, entrée `PASSWORD_CHANGED` au journal ; mot de passe de 9 caractères : 400 ; 129 caractères : 400 ; compte sans mot de passe préalable : le définit ; sans session : 401.
- [x] T010 [P] [US1] Vitest `web/projects/admin/src/app/pages/forgot-password/forgot-password.spec.ts` : étape 1 (e-mail requis), étape 2 « Vérifiez votre boîte e-mail » sur toute réponse 202, `aria-live`, identique avec ou sans compte (scénario 1).
- [x] T011 [P] [US1] Vitest `web/projects/admin/src/app/pages/password/password.spec.ts` : champs différents = message sous le second champ via `aria-describedby`, aucun appel API (FR-007) ; moins de 10 caractères refusé ; solidité affichée sans bloquer ; succès redirige vers le tableau de bord (scénario 3) ; quitter l'écran sans enregistrer : l'utilisateur reste connecté, mot de passe inchangé, lien consommé (clarification).
- [x] T012 [P] [US1] Vitest `web/projects/admin/src/app/pages/link/link.spec.ts` : lien expiré/utilisé affiche « Ce lien n'est plus valable » et le bouton « Recevoir un nouveau lien » vers `/forgot-password` (FR-004).
- [x] T013 [P] [US1] E2E `web/e2e/forgot-password.spec.ts` : parcours complet (connexion, « Mot de passe oublié ? », e-mail Mailpit, lien, nouveau mot de passe, tableau de bord, rejeu du lien) dans les projets Playwright **mobile (390 px) ET desktop (1440 px)**, en FR (l'AR est sans objet dans `admin`, voir R7) ; axe-core 0 violation WCAG 2.2 AA sur chaque écran ; aucun défilement horizontal de 360 à 1920 px (SC-005).

### Implémentation

- [x] T014 [US1] API : si T006 à T009 révèlent un écart, ajuster `api/src/main/java/mr/cjd/site/auth/domain/LinkRequestService.java`, `LinkConsumptionService.java`, `LoginService.java` et `web/AuthController.java` (réponse neutre au-delà de la limite, aucun jeton pour `DISABLED`/`INVITED`) ; libellé du journal « Réinitialisation du mot de passe » (au lieu de « Changement de mot de passe ») lorsque la session vient d'un lien `PASSWORD_RESET`, action `PASSWORD_CHANGED` conservée (hypothèse 3 du plan) ; la limite par IP renvoie 429 (exception FR-005). Sans écart : noter « aucun changement » dans le commit.
- [x] T015 [P] [US1] Créer `web/projects/admin/src/app/pages/forgot-password/` (`forgot-password.ts`, `.html`) : étapes 1 (demande) et 2 (lien envoyé), mise en page fidèle aux planches mobile et desktop, bascule à 1024 px, CSS logiques, cibles tactiles ≥ 44 px.
- [x] T016 [P] [US1] Étendre `web/projects/admin/src/app/pages/password/` : champ de confirmation, `<cjd-password-strength>` (T003), minimum de 10 caractères seul bloquant, message d'écart sous le second champ.
- [x] T017 [P] [US1] Étendre `web/projects/admin/src/app/pages/link/` : état « Ce lien n'est plus valable » + bouton « Recevoir un nouveau lien » (R4).
- [x] T018 [US1] Dans `web/projects/admin/src/app/pages/login/`, remplacer le bouton « Mot de passe oublié ? » par un lien vers `/forgot-password`.
- [x] T019 [US1] Vérifier le gabarit `PASSWORD_RESET` de `api/src/main/java/mr/cjd/site/auth/infra/AuthEmailSender.java` contre la maquette (R6) ; repère `[À CONFIRMER]` pour tout texte absent.

**Checkpoint** : US1 démontrable seule (MVP).

---

## Phase 4 : Polish et transversal

- [x] T020 [P] `./mvnw spotless:apply && ./mvnw verify` dans `api/` (Modulith verify inclus) ; corriger jusqu'au vert.
- [x] T021 [P] `cd web && npm run build && npm test` ; corriger jusqu'au vert.
- [x] T022 `cd web && npm run e2e -- forgot-password` en mobile ET desktop, deux lancements consécutifs stables.
- [x] T023 [P] Lighthouse « mobile 4G lente » ET « desktop » sur `/admin/forgot-password` et `/admin/new-password` (LCP < 2,5 s, accessibilité ≥ 95) dans `web/e2e/admin-lighthouse.spec.ts`.
- [x] T024 (parcours joué par E2E Playwright, mobile et desktop, 2 à 4 s par parcours, SC-001 largement tenu ; FR seul) Exécuter `quickstart.md` à la main, en chronométrant le parcours (SC-001 < 3 min) (FR puis AR, 390 et 1440 px) et noter le résultat en fin de ce fichier.
- [x] T025 Lancer `revue-spec`, `revue-securite`, `revue-a11y-rtl`, puis `verification-maquette` (mode A, fichiers `web/` modifiés) ; corriger les points bloquants ; soumettre les écarts maquette avant implémentation ; relancer ; la PR est à ouvrir par l'utilisateur (pas de push ici).

---

## Dépendances

- Setup (T001-T002) puis Foundational (T003-T005) puis US1 puis Polish.
- Tests T006-T013 avant l'implémentation T014-T019 ; T016 dépend de T003 ; T018 dépend de T005 ; T013 dépend de T015-T018.
- Parallèles : T001/T002 ; T003/T004 ; T006 à T013 ; T015/T016/T017 ; T020/T021/T023.

## Implementation Strategy

MVP = Phases 1 à 3 (spec à une seule user story). Commits par groupe cohérent : `feat(001.1): …`, `test(001.1): …`. Pas de migration : compatibilité N-1 inchangée.

## Couverture des scénarios

| Scénario / cas | Tests |
|---|---|
| US1.1 lien envoyé, neutre | T006, T010, T013 |
| US1.2 ouverture < 15 min | T008, T013 |
| US1.3 enregistrement | T009, T011, T013 |
| Cas limites (limite, expiré, champs, < 10, normalisation, désactivé/invité) | T007, T008, T011, T012, T013 |
