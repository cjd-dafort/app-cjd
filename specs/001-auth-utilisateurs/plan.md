# Implementation Plan: Authentification et gestion des utilisateurs

**Branch**: `001-auth-utilisateurs` | **Date**: 2026-10-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-auth-utilisateurs/spec.md`

## Summary

Connexion au backoffice par lien magique à usage unique (15 min) ou par e-mail + mot de passe, deux rôles
(Administrateur, Éditeur), invitation et gestion des comptes par l'administrateur, limitation des tentatives,
journal d'activité. Approche : sessions serveur Spring Session JDBC avec cookie `SESSION` et CSRF
`XSRF-TOKEN` (ADR-0002) ; jetons de connexion de 32 octets dont seul le hash SHA-256 est stocké ;
Argon2id pour les mots de passe ; Bucket4j en mémoire ; module Modulith `auth` ; écrans Angular
`/admin/connexion` et `/admin/parametres#utilisateurs`. Détails et décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)

**Primary Dependencies**:
  - API : Spring Boot 4.1 (Spring Framework 7) — Web MVC, Security, Session JDBC, Data JPA, Validation,
    Mail, Actuator ; Spring Modulith ; Flyway ; Bucket4j.
    *Ajoutées par cette spec* (déjà prévues par `api/pom.xml` et la spec technique §2) : `spring-boot-starter-session-jdbc`,
    `spring-boot-starter-mail`, Bucket4j. *Hors liste, à valider* : BouncyCastle (voir « Dépendances à valider »).
  - Front : Angular 22 (standalone, signals, zoneless), Angular CDK, Tailwind CSS 4. Deux dépendances front de développement : `axe-core` et `@playwright/test` (tests d'accessibilité, listé dans la spec technique §2 « Testing » ; aucun impact sur le poids du site).

**Storage**: PostgreSQL 18 (tables `utilisateur`, `jeton_connexion`, `journal`, tables Spring Session)

**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), Spring Modulith verify ;
  Vitest (Angular) ; Playwright (E2E, parcours P1) ; axe-core ; Mailpit pour lire les e-mails en test

**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes

**Project Type**: web — monorepo `api/` (Maven) + `web/` (`admin`, `ui`)

**Performance Goals**: API p95 < 200 ms hors envoi d'e-mail ; connexion complète au téléphone < 1 min (SC-001)

**Constraints**: backoffice en français seulement (clarification 2) ; WCAG 2.2 AA ; mobile d'abord (390 px) ;
  même origine (pas de CORS) ; une seule instance d'API (limiteur en mémoire) ; aucun secret dans le dépôt

**Scale/Scope**: < 10 comptes, 2 écrans (connexion ; liste et gestion des utilisateurs) + écran « changer mon mot de passe »

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ avec réserve | Concerne le site public. Le backoffice est en français seulement (spec technique §9.2 et clarification 2) ; aucun texte d'interface n'est ajouté à `site`. |
| II. Mobile et desktop à égalité | ⚠️ | Écrans conçus à 390 px, zones tactiles ≥ 44 px, lien magique ouvert au téléphone. Écart v1.2 : parité desktop (1440 px, défilement 360-1920 px) à traiter par les specs 017 et 019. |
| III. Sobre en données | ✅ | Aucun impact sur le site public. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Libellés de champs, focus visible, messages d'erreur annoncés, test axe sur chaque écran. |
| V. Rien d'inventé | ✅ | Aucune adresse réelle dans le dépôt ; le premier administrateur est inséré à la main. |
| VI. Le bureau garde la main | ✅ | Journal de chaque connexion, invitation, changement de rôle, désactivation (FR-010). |
| VII. Sécurité par défaut | ✅ | Pas d'inscription publique, Argon2id, cookie `HttpOnly; Secure; SameSite=Lax`, CSRF, limitation de débit, réponse neutre. |
| VIII. Simple à exploiter | ✅ avec action | Procédure d'amorçage du premier administrateur à documenter (quickstart). |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`). |
| X. Fidèle aux maquettes | ⚠️ à vérifier | Écrans « BO mobile · Connexion » à relire dans `docs/design/` avant l'implémentation (tâche dédiée). |
| Règle : textes visibles hors `fr.json`/`ar.json` | n/a | Concerne `site` seulement. |
| Règle : CSS physique interdite | ✅ | Propriétés logiques dans `admin` et `ui` (règle appliquée aussi ici). |
| Règle : `/api/admin/**` 401 sans session, 403 pour un éditeur | ✅ | Test paramétré sur **toutes** les routes (SC-002) ; le socle actuel répond 403 sans session et sera corrigé (voir research R-08). |
| Règle : migrations rejouées sur base vide | ✅ | `V001__auth.sql` rejouée par Testcontainers à chaque exécution. |
| Règle : dépendance front sans justification | ✅ | `axe-core` (dev), justifiée dans « Dépendances à valider ». |

**Post-conception** : mêmes verdicts ; les points d'attention ont été acceptés (voir « Points à valider »).

## Project Structure

### Documentation (this feature)

```text
specs/001-auth-utilisateurs/
├── plan.md              # Ce fichier
├── research.md          # Décisions et alternatives
├── data-model.md        # Entités, contraintes, transitions
├── quickstart.md        # Validation de bout en bout + amorçage du 1er administrateur
├── contracts/
│   └── auth-api.yaml    # OpenAPI 3.1 des routes /api/auth/** et /api/admin/utilisateurs
├── checklists/requirements.md
└── tasks.md             # Produit par /speckit-tasks (pas par cette commande)
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── auth/
│   ├── api/                 # UtilisateurActuel (id, rôle) pour les autres modules ; événement ActiviteEffectuee
│   ├── web/                 # AuthController, UtilisateursAdminController, DTO record, gestion d'erreurs
│   ├── domaine/             # Utilisateur, JetonConnexion, Role, StatutUtilisateur, TypeJeton, règles (dernier admin…)
│   └── infra/               # Repositories JPA, envoi d'e-mail, limiteur Bucket4j, révocation de sessions
├── commun/
│   ├── SecuriteConfig.java  # étendu : sessions JDBC, 401 sans session, filtre « dernière activité »
│   └── (journal)            # écouteur transactionnel de ActiviteEffectuee → table journal
└── …
api/src/main/resources/
├── application.yml          # + session JDBC (30 j), mail, durée des jetons, limites
└── db/migration/V001__auth.sql
api/src/test/java/mr/cjd/site/auth/   # tests d'intégration Testcontainers + Mailpit, un par scénario

web/projects/admin/src/app/
├── auth/                    # service de session, intercepteur CSRF/401, garde de route par rôle
├── pages/connexion/         # bascule lien ↔ mot de passe, « Vérifiez votre boîte e-mail », lien expiré
├── pages/lien/              # page ouverte depuis l'e-mail : consomme le jeton
├── pages/parametres/utilisateurs/   # liste, invitation, rôle, désactivation, renvoi d'invitation
└── pages/mot-de-passe/      # définir / changer son mot de passe
web/e2e/                     # parcours P1 Playwright (lien magique, mot de passe, invitation)
```

**Structure Decision**: web application, structure existante du monorepo ; le code métier vit dans le module
Modulith `auth` (ADR-0001), le journal technique dans `commun`, les écrans dans `projects/admin`.

## Dépendances à valider

| Dépendance | Raison | Statut |
|---|---|---|
| `spring-boot-starter-session-jdbc`, `spring-boot-starter-mail`, Bucket4j | Prévues par la spec technique | OK, versions gérées par le BOM ou à figer à l'implémentation |
| `@playwright/test` (front, `devDependencies`) | Parcours E2E des user stories P1 (constitution IX) ; ajouté en fin de spec (T029, T049) | Listé dans la spec technique §2 et §12 ; aucun impact sur le poids du site |
| `axe-core` (front, `devDependencies`) | Tests d'accessibilité WCAG 2.2 AA de chaque écran (constitution IV) ; ajouté en phase 7 (T060) | Listé dans la spec technique ; justifié ici (règle « dépendance front ») |
| **BouncyCastle** (`org.bouncycastle:bcprov-jdk18on`) | `Argon2PasswordEncoder` de Spring Security en dépend pour Argon2id (imposé par plan-input et constitution VII) | **Hors spec technique : accepté le 2026-10-08** |

## Points à valider (acceptés le 2026-10-08)

1. **BouncyCastle** (ci-dessus) : alternative sans dépendance = bcrypt, déjà admis par la constitution.
2. **Consommation du lien par POST** plutôt que GET (R-03) : écart avec le `plan-input.md`, motivé par les
   prélecteurs de liens des messageries.
3. **Table `journal` créée dès `V001`** (R-07) alors que la spec technique la place dans `V011__journal.sql`.

## Complexity Tracking

Aucune violation de la constitution à justifier.
