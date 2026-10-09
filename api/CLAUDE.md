# api/ — règles Spring Boot

Spring Boot 4.1, Java 25, PostgreSQL 18. Référence : spec technique §7 (architecture), §8 (données), ADR-0001 à 0004.

## Architecture (ADR-0001)

- Monolithe modulaire **Spring Modulith** : un sous-package direct de `mr.cjd.site` = un module
  (`auth`, `parametres`, `medias`, `contenus`, `equipe`, `messages`, `tableaudebord`, `publique`, `commun`).
- Dans un module : `api/` (ce que les autres modules peuvent utiliser), `web/` (contrôleurs + DTO `record`), `domaine/` (entités, règles), `infra/` (repositories).
- Un module n'importe jamais l'intérieur d'un autre ; sinon passer par son `api/` ou par un événement (`ContenuPublie`, `MessageRecu`).
- `ModulesTests` vérifie ces frontières : il doit toujours passer.

## Conventions

- Spring Boot 4 : starters modulaires (`spring-boot-starter-webmvc`, `-flyway`…) et starters de test associés (`-webmvc-test`, `-security-test`).
- Entités jamais exposées par un contrôleur : DTO en `record`.
- Règles métier dans les entités (`action.publier(horloge, auteur)`), pas dans les contrôleurs.
- Champs bilingues : `@Embeddable TexteBilingue(fr, ar)` → colonnes `xxx_fr`, `xxx_ar`.
- Publication : statut + `brouillon jsonb` + `@Version` (spec technique §7.3).
- Erreurs : `ProblemDetail` (RFC 9457) avec libellés français et `errors[]` par champ.
- Heure : injecter `Clock` ; fuseau `Africa/Nouakchott`.
- Routes : `/api/public/**` (sans session, cache 60 s), `/api/admin/**` (session ; `@PreAuthorize("hasRole('ADMIN')")` si réservé), `/api/auth/**`.
- Sécurité : sessions JDBC + cookie `HttpOnly`, CSRF `XSRF-TOKEN` (ADR-0002). Pas de JWT.
- E-mail : uniquement via `spring.mail.*` (SMTP) ; en dev, Mailpit sur `localhost:1025` (ADR-0004).
- Médias : uniquement via l'interface `StockageMedias` (ADR-0003).

## Base de données

- Schéma uniquement par Flyway (`ddl-auto: validate`). Fichiers `src/main/resources/db/migration/VNNN__sujet.sql`, numérotés par spec.
- Clés UUID v7 ; `created_at`, `updated_at`, `updated_by` sur les tables éditoriales.

## Tests

- `./mvnw verify` : unitaires + intégration Testcontainers (`postgres:18`, Docker requis) + Modulith.
- Pour chaque route `/api/admin/**` : un test « 401 sans session », et « 403 pour un éditeur » si réservée à l'administrateur.
- Nommer les méthodes de test en anglais : `editorCannotDeleteAction()` ; `@DisplayName` en français autorisé.
