-- SPEC 012, MigrateCommandTests : migration valide, qui ne doit PAS rester appliquée si la suivante échoue.
CREATE TABLE deploy_probe (id integer PRIMARY KEY);
