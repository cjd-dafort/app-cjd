# api — Spring Boot 4.1 / Java 25

- Le wrapper Maven (`mvnw`) est versionné : `./mvnw verify`.
- Base locale : `docker compose -f ../infra/compose.dev.yml up -d`, puis `./mvnw spring-boot:run`.
- Tests : `./mvnw verify` (Docker requis pour Testcontainers).
- Format : `./mvnw spotless:apply`.
- Documentation des modules : `target/spring-modulith-docs/` après les tests.
- Règles de code : voir `.claude/rules/api.md` et `.claude/rules/base-de-donnees.md`.

## Authentification (SPEC 001)

- Sessions serveur (Spring Session JDBC), cookie `SESSION`, CSRF par `XSRF-TOKEN` : ADR-0002. Contrat des routes : `specs/001-auth-utilisateurs/contracts/auth-api.yaml`.
- En développement HTTP (`localhost`), lancer avec `CJD_COOKIE_SECURE=false` : le navigateur refuse sinon le cookie `Secure`.
  ```bash
  CJD_COOKIE_SECURE=false CJD_ADMIN_URL=http://localhost:4300/admin ./mvnw spring-boot:run
  ```
- Les e-mails partent vers Mailpit (`localhost:1025`, interface http://localhost:8025) avec `compose.dev.yml`. Le lien d'un e-mail pointe vers `CJD_ADMIN_URL`.
- Variables, durées et seuils (`cjd.auth.*`) : voir `docs/exploitation.md`.
- Premier administrateur : à insérer à la main, voir `docs/exploitation.md`.
- Ports déjà pris sur votre machine ? Voir `docs/demarrage.md` (étape 4) : `SERVER_PORT` et `SPRING_DATASOURCE_URL` suffisent.
