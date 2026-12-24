-- SPEC 007.1 : lien facultatif d'un membre du bureau vers sa fiche du registre. Supprimer la fiche vide le lien.
-- Numérotée après la dernière migration : « member » vient de V014. Compatible N-1 : colonne ajoutée, facultative.

ALTER TABLE board_member
    ADD COLUMN registry_member_id uuid REFERENCES member (id) ON DELETE SET NULL;

CREATE INDEX board_member_registry_member ON board_member (registry_member_id);
