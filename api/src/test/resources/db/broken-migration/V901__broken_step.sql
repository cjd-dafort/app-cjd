-- SPEC 012, MigrateCommandTests : migration invalide (table inconnue).
ALTER TABLE table_that_does_not_exist ADD COLUMN x integer;
