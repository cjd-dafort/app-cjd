-- SPEC 013, revue de sécurité : un justificatif remplacé reste conservé (jamais purgé), et un justificatif d'une
-- opération validée ou annulée ne se détache ni ne se supprime, même par SQL direct.
ALTER TABLE cash_receipt
    ADD COLUMN replaced_from uuid NULL REFERENCES cash_transaction (id);

COMMENT ON COLUMN cash_receipt.replaced_from IS
    'Opération dont le justificatif a été retiré en modification : il reste conservé pour l''historique.';

CREATE FUNCTION cash_receipt_guard() RETURNS trigger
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
    IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id THEN
        SELECT status INTO linked FROM cash_transaction WHERE id = OLD.transaction_id;
        IF linked IN ('VALIDATED', 'CANCELLED') THEN
            RAISE EXCEPTION 'Le justificatif d''une opération validée ou annulée ne se retire pas';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER cash_receipt_guard
    BEFORE UPDATE OR DELETE ON cash_receipt
    FOR EACH ROW EXECUTE FUNCTION cash_receipt_guard();
