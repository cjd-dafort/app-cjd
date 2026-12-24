-- SPEC 007.2 : le bailleur partenaire d'une subvention est une vraie référence. Supprimer le partenaire vide le
-- rattachement (le nom du bailleur reste dans « funder ») ; une écriture concurrente ne peut plus le rétablir.
-- Numérotée après la dernière migration : grant_funding vient de V015, et la version N-1 l'ignore (« future »).
-- Compatible N-1 : aucune colonne retirée ni renommée ; l'ancienne API n'écrit que des partenaires existants.

UPDATE grant_funding g
SET partner_id = NULL
WHERE g.partner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM partner p WHERE p.id = g.partner_id);

ALTER TABLE grant_funding
    ADD CONSTRAINT grant_funding_partner FOREIGN KEY (partner_id) REFERENCES partner (id) ON DELETE SET NULL;
