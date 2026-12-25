-- Lot volontairement incomplet (SPEC 025, FR-009) : accepté par les contraintes SQL, refusé par DemoDataCheck.
UPDATE media SET alt_fr = NULL WHERE id IN (SELECT portrait_id FROM board_member);
