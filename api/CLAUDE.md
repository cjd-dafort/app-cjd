# api/ — règles Spring Boot

Spring Boot 4.1, Java 25, PostgreSQL 18. Référence : spec technique §7 (architecture), §8 (données), ADR-0001 à 0004.

## Architecture (ADR-0001)

- Monolithe modulaire **Spring Modulith** : un sous-package direct de `mr.cjd.site` = un module
  (`auth`, `settings`, `media`, `content`, `team`, `messages`, `dashboard`, `publicsite`, `common`).
- Dans un module : `api/` (ce que les autres modules peuvent utiliser), `web/` (contrôleurs + DTO `record`), `domain/` (entités, règles), `infra/` (repositories).
- Un module n'importe jamais l'intérieur d'un autre ; sinon passer par son `api/` ou par un événement (`ContentPublished`, `MessageReceived`).
- `ModulesTests` vérifie ces frontières : il doit toujours passer.

## Conventions

- **Identifiants en anglais** (ADR-0008, `docs/glossary.md`) : classes, méthodes, champs, tables, colonnes, chemins REST, valeurs d'énumération, propriétés `cjd.*`, variables d'environnement `CJD_*`. Commentaires et messages utilisateur en français.

- Spring Boot 4 : starters modulaires (`spring-boot-starter-webmvc`, `-flyway`…) et starters de test associés (`-webmvc-test`, `-security-test`).
- Entités jamais exposées par un contrôleur : DTO en `record`.
- Règles métier dans les entités (`action.publish(clock, author)`), pas dans les contrôleurs.
- Champs bilingues : `@Embeddable BilingualText(fr, ar)` → colonnes `xxx_fr`, `xxx_ar`.
- Publication : `status` + `draft jsonb` + `@Version` (spec technique §7.3).
- Erreurs : `ProblemDetail` (RFC 9457) avec libellés français et `errors[]` par champ.
- Heure : injecter `Clock` ; fuseau `Africa/Nouakchott`.
- Routes : `/api/public/**` (sans session, cache 60 s), `/api/admin/**` (session ; `@PreAuthorize("hasRole('ADMIN')")` si réservé), `/api/auth/**`.
- Sécurité : sessions JDBC + cookie `HttpOnly`, CSRF `XSRF-TOKEN` (ADR-0002). Pas de JWT.
- E-mail : uniquement via `spring.mail.*` (SMTP) ; en dev, Mailpit sur `localhost:1025` (ADR-0004).
- Médias : uniquement via l'interface `MediaStorage` (ADR-0003).

## Base de données

- Schéma uniquement par Flyway (`ddl-auto: validate`). Fichiers `src/main/resources/db/migration/VNNN__subject.sql`, numérotés par spec (V004.1 a renommé le schéma en anglais ; les migrations déjà appliquées gardent leur nom d'origine : Flyway le vérifie).
- **Migrations compatibles avec la version précédente** (SPEC 012) : `deploy.sh` migre la base avant de basculer, l'ancienne API tourne donc un moment sur le nouveau schéma. On ajoute avant de retirer : ne jamais supprimer ni renommer une colonne ou une table encore lue par la version N-1 ; le retrait se fait à la version suivante.
- Toutes les migrations en attente passent dans **une** transaction (`spring.flyway.group=true`) : pas d'instruction non transactionnelle (`CREATE INDEX CONCURRENTLY`, `VACUUM`, `ALTER TYPE … ADD VALUE` sur une énumération utilisée dans la même migration) dans une migration versionnée.
- Clés UUID v7 ; `created_at`, `updated_at`, `updated_by` sur les tables éditoriales.

## Tests

- `./mvnw verify` : unitaires + intégration Testcontainers (`postgres:18`, Docker requis) + Modulith.
- Pour chaque route `/api/admin/**` : un test « 401 sans session », et « 403 pour un éditeur » si réservée à l'administrateur.
- Nommer les méthodes de test en anglais : `editorCannotDeleteAction()` ; `@DisplayName` en français autorisé.
