# api — Spring Boot 4.1 / Java 25

- Première fois : `mvn -N wrapper:wrapper` (génère `mvnw`), puis `./mvnw verify`.
- Base locale : `docker compose -f ../infra/compose.dev.yml up -d`, puis `./mvnw spring-boot:run`.
- Tests : `./mvnw verify` (Docker requis pour Testcontainers).
- Format : `./mvnw spotless:apply`.
- Documentation des modules : `target/spring-modulith-docs/` après les tests.
- Règles de code : voir `api/CLAUDE.md`.
