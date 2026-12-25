---
paths:
  - "api/src/main/resources/db/**"
  - "api/**/domain/**"
  - "api/**/infra/**"
---
# Base de données

- Schéma uniquement par Flyway (`ddl-auto: validate`). Fichiers `api/src/main/resources/db/migration/VNNN__subject.sql`,
  numérotés par spec (V004.1 a renommé le schéma en anglais ; les migrations déjà appliquées gardent leur nom
  d'origine : Flyway le vérifie).
- Une nouvelle migration par changement ; une migration déjà commitée n'est jamais modifiée
  **(hook : flyway-migration)**.
- **Migrations compatibles avec la version précédente** (SPEC 012) : `deploy.sh` migre la base avant de basculer,
  l'ancienne API tourne donc un moment sur le nouveau schéma. On ajoute avant de retirer : ne jamais supprimer ni
  renommer une colonne ou une table encore lue par la version N-1 ; le retrait se fait à la version suivante.
  Au retour arrière, N-1 ignore les migrations qu'elle ne connaît pas (`ignore-migration-patterns`).
- Toutes les migrations en attente passent dans **une** transaction (`spring.flyway.group=true`) : pas
  d'instruction non transactionnelle (`CREATE INDEX CONCURRENTLY`, `VACUUM`, `ALTER TYPE … ADD VALUE` sur une
  énumération utilisée dans la même migration) dans une migration versionnée.
- Clés UUID v7 ; `created_at`, `updated_at`, `updated_by` sur les tables éditoriales.
