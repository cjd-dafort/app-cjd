-- SPEC 013, revue de sécurité (PR #22) : renforce la garde des justificatifs posée par V013_1, même par SQL direct.
-- - Le contenu d'un justificatif joint ou remplacé (fichier, type, taille, auteur de l'envoi) ne change plus : on ne
--   substitue pas la pièce d'une dépense.
-- - Un justificatif remplacé reste archivé : `replaced_from` ne repasse pas à NULL (sinon il redeviendrait supprimable).
-- La date d'envoi (`uploaded_at`) n'est pas une pièce justificative et reste modifiable (purge, tests).
CREATE OR REPLACE FUNCTION cash_receipt_guard() RETURNS trigger
    LANGUAGE plpgsql AS
$$
DECLARE
    linked text;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.transaction_id IS NOT NULL OR OLD.replaced_from IS NOT NULL THEN
            RAISE EXCEPTION 'Un justificatif joint à une opération ne se supprime jamais';
        END IF;
        RETURN OLD;
    END IF;
    IF OLD.transaction_id IS NOT NULL OR OLD.replaced_from IS NOT NULL THEN
        IF NEW.storage_key IS DISTINCT FROM OLD.storage_key
            OR NEW.content_type IS DISTINCT FROM OLD.content_type
            OR NEW.size IS DISTINCT FROM OLD.size
            OR NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by THEN
            RAISE EXCEPTION 'Le fichier d''un justificatif joint ou remplacé ne se modifie pas';
        END IF;
    END IF;
    IF OLD.replaced_from IS NOT NULL AND NEW.replaced_from IS NULL THEN
        RAISE EXCEPTION 'Un justificatif remplacé reste archivé';
    END IF;
    IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id THEN
        SELECT status INTO linked FROM cash_transaction WHERE id = OLD.transaction_id;
        IF linked IN ('VALIDATED', 'CANCELLED') THEN
            RAISE EXCEPTION 'Le justificatif d''une opération validée ou annulée ne se retire pas';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
