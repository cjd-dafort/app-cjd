-- SPEC 021 : la réémission marque l'ancienne carte « remplacée » (avec le lien vers la nouvelle) avant d'insérer la
-- nouvelle, à cause de l'index « une carte active par membre et par exercice » : le lien est vérifié à la validation.
ALTER TABLE membership_card DROP CONSTRAINT membership_card_replaced_by_fkey;
ALTER TABLE membership_card
    ADD CONSTRAINT membership_card_replaced_by_fkey FOREIGN KEY (replaced_by) REFERENCES membership_card (id)
        DEFERRABLE INITIALLY DEFERRED;
