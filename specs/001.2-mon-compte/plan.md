# Implementation Plan: Mon compte (enfant de la SPEC 001)

**Branch**: `001.2-mon-compte` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: `spec.md` ; §2 de `docs/reference/specification-technique-cjd.md` ; `docs/specs-input/001.2-mon-compte/plan-input.md` ; code existant du module `auth` (SPEC 001).

## Summary

Exposer dans un écran « Mon compte » (`/account`) ce que la SPEC 001 a livré à moitié : identité en lecture seule,
nom modifiable, mot de passe, liste des sessions avec fermeture individuelle ou « Fermer les autres », déconnexion.
Approche : **étendre** le module `auth` (API : `AuthController`, `ProfileService`, `RevocationSessions`, `SessionOpening` ;
front : `SessionService`, page `password`, barre latérale). Aucune table nouvelle : les sessions sont déjà dans
`SPRING_SESSION` (Spring Session JDBC, appareil déjà posé en attribut `device`). Aucune migration Flyway.

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6 / Angular 22 (front)
**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Session JDBC, Validation), Spring Modulith ; Angular standalone/signals, Transloco, Tailwind 4. Aucune nouvelle dépendance.
**Storage**: PostgreSQL 18 ; tables existantes `users`, `spring_session`, `spring_session_attributes`, journal d'activité. Pas de migration.
**Testing**: JUnit 5 + Testcontainers + Spring Modulith verify (API) ; Vitest (front) ; Playwright mobile 390 px ET desktop 1440 px ; axe-core ; Lighthouse CI.
**Target Platform**: Linux VPS, Docker Compose
**Project Type**: web — `api/` + `web/projects/admin`
**Performance Goals**: API p95 < 200 ms ; LCP < 2,5 s mobile 4G lente et desktop
**Constraints**: FR/AR + RTL, WCAG 2.2 AA, aucun défilement horizontal 360-1920 px, CSRF sur toute écriture, 401 sans session
**Scale/Scope**: < 10 comptes ; 1 écran backoffice (2 formats) ; 4 routes API nouvelles

## Constitution Check

| Principe | Verdict |
|---|---|
| I. Bilingue | OK : libellés dans les dictionnaires FR/AR du backoffice (clés Transloco en anglais) ; RTL par propriétés logiques |
| II. Mobile = desktop | OK : `BO-Mobile-Compte` (via Plus) et `BO-PC-Compte` (menu Réglages) ; E2E dans les deux formats ; zones tactiles 44 px |
| III. Sobre | OK : écran chargé en lazy-loading, aucune dépendance ajoutée |
| IV. Accessible | OK : formulaires étiquetés, erreurs annoncées, focus géré, axe + Lighthouse >= 95 |
| V. Rien d'inventé | OK : appareil/navigateur absents affichent un libellé générique ; textes sans maquette marqués `[À CONFIRMER]` |
| VI. Bureau garde la main | OK : n'affecte pas la publication ; modifications du compte journalisées |
| VII. Sécurité | OK : sessions cookie HttpOnly, CSRF, mot de passe haché (déjà en place), propriétaire seul, 404 uniforme sur session d'autrui |
| VIII. Simple à exploiter | OK : aucun service, aucune migration |
| IX. Testé | OK : un test par scénario (voir quickstart) |
| X. Fidèle maquettes | À vérifier en revue `verification-maquette` (consultative) |

Gate II : maquettes mobile et desktop citées dans la spec ; parcours E2E prévu dans les deux formats. Aucun écart : pas de section Complexity Tracking.
Re-contrôle après conception : inchangé, aucun écart.

## Project Structure

### Documentation (this feature)

```text
specs/001.2-mon-compte/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/account-api.yaml
```

### Source Code (extension du code existant)

```text
api/src/main/java/mr/cjd/site/auth/
├── domain/ProfileService.java        # + rename(userId, name) (+ journal ACCOUNT_RENAMED)
├── domain/LoginService.java          # changePassword : + journal PASSWORD_CHANGED
├── infra/RevocationSessions.java     # + list(userId, currentId), revokeOne(userId, sessionId), journal SESSIONS_REVOKED
├── infra/SessionOpening.java         # inchangé (attribut `device` déjà posé)
├── web/AuthController.java           # + PATCH /me ; + routes /me/sessions
└── web/dto/                          # + ProfileUpdate, SessionDto
api/src/test/java/mr/cjd/site/auth/   # tests MockMvc/Testcontainers par scénario + 401 / CSRF / isolation entre comptes

web/projects/admin/src/app/
├── pages/account/                    # account.ts/html, account.service.ts, sections identité / mot de passe / sessions
├── app.routes.ts                     # + route `account` (connectedGuard, tous rôles)
├── pages/more/more.ts                # entrée « Mon compte » (mobile)
├── layout/bo-sidebar.ts, navigation.service.ts  # entrée dans Réglages (desktop) ; avatar -> /account
└── auth/session.service.ts           # mise à jour de l'utilisateur après PATCH du nom
web/projects/admin/e2e/               # parcours mobile ET desktop
docs/glossary.md                      # + Mon compte = Account, sessions, device
```

**Structure Decision**: aucun nouveau module ni paquet ; tout reste dans `auth` (spec parente). La page `password`
existante (`/password`, atteinte par le lien « Mot de passe oublié ») est conservée ; l'écran `/account` réutilise sa logique
via un composant de formulaire partagé, sans le dupliquer.

## Hypothèses (plan)

1. Chemins REST en anglais, alignés sur l'existant : `/api/auth/me` (et non `/moi`), `/api/auth/me/sessions`, route Angular `/account` (pas `/admin/compte`, `/admin` est le projet Angular).
2. `GET /api/auth/me` existe déjà ; on y ajoute seulement `email` à `Me` (affichage en lecture seule), champ additif compatible N-1.
3. Fermer toutes les autres : `DELETE /api/auth/me/sessions?others=true` (l'ancien `autres=true` est traduit).
4. Identifiant de session exposé : identifiant opaque dérivé (HMAC du session id) et non l'identifiant de cookie, pour ne jamais divulguer un cookie valide ; correspondance faite côté serveur parmi les sessions du compte.
5. Fermer une session inconnue, déjà fermée, d'autrui ou la session courante : 204 pour inconnue/fermée, 404 uniforme pour d'autrui (indiscernable de « inconnue »), 409 pour la courante.
   Choix retenu simple : 204 pour tout cas non actionnable sauf la courante (409), sans révéler l'existence.
6. Libellé appareil/navigateur : dérivé du `User-Agent` abrégé stocké (`device`) par un analyseur léger maison (familles Chrome/Firefox/Safari/Edge, Android/iOS/Windows/macOS/Linux) ; sinon libellé générique. Pas de dépendance.
7. Dernière activité d'une session : `last_access_time` de `spring_session` (déjà tenu à jour par Spring Session).
8. Journal : événements `PASSWORD_CHANGED`, `SESSIONS_REVOKED` (réutilisé), `ACCOUNT_RENAMED` ; jamais de mot de passe.
9. Entrée de menu : visible à tous les rôles ; `connectedGuard` sans `roleGuard`.
