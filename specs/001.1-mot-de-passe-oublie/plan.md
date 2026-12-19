# Implementation Plan: Mot de passe oublié (SPEC 001.1)

**Branch**: `001.1-mot-de-passe-oublie` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: `spec.md`, §2 de `docs/reference/specification-technique-cjd.md`, `docs/specs-input/001.1-mot-de-passe-oublie/plan-input.md`, `specs/001-auth-utilisateurs/` (plan, data-model, contracts).

## Summary

Spec **enfant** de la SPEC 001 : on **étend** l'existant, sans nouvelle table ni nouveau point d'entrée REST. Le
back-end sait déjà demander un lien `reason=PASSWORD_RESET` (`POST /api/auth/link`), le consommer (`POST
/api/auth/link/{token}` → `destination=PASSWORD`, autres sessions fermées dès l'ouverture) et enregistrer le mot de
passe (`PUT /api/auth/me/password`, autres sessions fermées, journal `PASSWORD_CHANGED`). Le travail est surtout front
(parcours en 3 étapes de la maquette `BO-Mobile-MotDePasse` / `BO-PC-MotDePasse`) plus quelques ajustements API
vérifiés par test : voir `research.md`.

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Node.js ≥ 24.15 (front)
**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Session JDBC, Data JPA, Validation, Mail), Bucket4j, Flyway ; Angular 22 (standalone, signals, zoneless), Tailwind CSS 4, Transloco. **Aucune dépendance ajoutée** (l'indicateur de solidité est du code maison, sans zxcvbn).
**Storage**: PostgreSQL 18 ; tables existantes `utilisateur`, `jeton_connexion` (type `REINITIALISATION`), `journal`, `SPRING_SESSION`. **Aucune migration.**
**Testing**: JUnit 5 + Testcontainers, Modulith verify ; Vitest + axe-core ; Playwright mobile ET desktop
**Target Platform**: Linux VPS, Docker Compose
**Project Type**: web — `api/` + `web/projects/admin`
**Performance Goals**: API p95 < 200 ms ; LCP < 2,5 s ; parcours demande → tableau de bord < 3 min (SC-001)
**Constraints**: FR/AR + RTL ; WCAG 2.2 AA ; réponse neutre identique (anti-énumération) ; pas de défilement horizontal 360-1920 px
**Scale/Scope**: < 10 comptes ; 3 écrans (demande, lien envoyé, nouveau mot de passe) + état « lien plus valable »

## Constitution Check

*Gate avant Phase 0, revérifié après Phase 1.*

| Principe | Statut |
|---|---|
| I. Bilingue à égalité | OK : clés Transloco `fr.json`/`ar.json`, CSS logiques, test RTL |
| II. Mobile et desktop à égalité | OK : planches `BO-Mobile-MotDePasse` et `BO-PC-MotDePasse` ; E2E Playwright dans les deux formats ; bascule 1024 px |
| III. Sobre en données | OK : aucune donnée nouvelle |
| IV. Accessible | OK : libellés liés, `aria-live` sur la confirmation, axe, cibles tactiles |
| V. Rien d'inventé | OK : textes de la maquette, absents en `[À CONFIRMER]` |
| VI. Le bureau garde la main | OK : parcours autonome, tracé au journal |
| VII. Sécurité par défaut | OK : jeton haché à usage unique, 15 min, limites 3/15 min, réponse neutre, sessions révoquées |
| VIII. Simple à exploiter | OK : aucun nouveau service |
| IX. Testé avant d'être livré | OK : un test par scénario ; 401 sur `PUT /api/auth/me/password` |
| X. Fidèle aux maquettes | OK : comparaison à l'artifact distant (`verification-maquette`) |

Règles vérifiables : aucune nouvelle route `/api/admin/**` (donc pas de test 403) ; pas de migration ; pas de dépendance ; identifiants en anglais. **Aucune violation.** Re-check post-design : inchangé.

## Project Structure

### Documentation

```text
specs/001.1-mot-de-passe-oublie/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/auth-api-delta.md
└── tasks.md
```

### Source Code (extension du code existant)

```text
api/src/main/java/mr/cjd/site/auth/   # domain/LinkRequestService, LinkConsumptionService, LoginService ; web/AuthController
api/src/test/java/mr/cjd/site/auth/   # tests d'acceptation 001.1
web/projects/admin/src/app/
├── pages/forgot-password/            # NOUVEAU : étapes 1 (demande) et 2 (lien envoyé)
├── pages/password/                   # ÉTENDU : étape 3 (confirmation + solidité), route /new-password
├── pages/link/                       # ÉTENDU : état « Ce lien n'est plus valable » + « Recevoir un nouveau lien »
├── pages/login/                      # « Mot de passe oublié ? » devient un lien vers /forgot-password
└── app.routes.ts
web/projects/ui/src/lib/password-strength/   # NOUVEAU composant réutilisable (motif répété : US4 le réutilisera)
web/e2e/forgot-password.spec.ts
```

**Structure Decision** : extension du module `auth` et du projet `admin` ; un composant `ui` pour l'indicateur de solidité.

## Hypothèses retenues (mineures)

1. Routes : `/admin/forgot-password` et `/admin/new-password` (traduction de `mot-de-passe-oublie`, `nouveau-mot-de-passe`) ; l'ancienne route `/password` redirige vers `/new-password`.
2. Pas de nouvelle API : le contrat de la SPEC 001 suffit (voir `contracts/`).
3. Journal : on garde l'action `PASSWORD_CHANGED` (confirmé) ; le libellé devient « Réinitialisation du mot de passe » pour la voie lien `PASSWORD_RESET`, « Changement de mot de passe » sinon.
4. Solidité : 4 niveaux calculés côté client (longueur, classes de caractères), informatif seulement.
5. « Quitter sans enregistrer » : l'utilisateur reste connecté, mot de passe inchangé, lien consommé (clarification).
