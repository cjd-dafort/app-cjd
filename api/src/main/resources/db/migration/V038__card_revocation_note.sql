-- SPEC 021.1 : précision facultative d'une révocation. Ajout seulement : compatible avec la version N-1.
ALTER TABLE membership_card ADD COLUMN revocation_note varchar(200) NULL;
