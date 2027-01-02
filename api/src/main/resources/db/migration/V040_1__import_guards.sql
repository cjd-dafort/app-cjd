-- SPEC 038 : gardes des opérations reprises, sans effet sur les autres. Compatible avec l'API N-1.

-- Garde de V035_1 ; une opération reprise ne se modifie pas, son justificatif ne s'en détache donc jamais.
CREATE OR REPLACE FUNCTION cash_receipt_guard() RETURNS trigger
    LANGUAGE plpgsql AS
$$
DECLARE
    locked boolean;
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
        SELECT status = 'CANCELLED'
                   OR (status = 'VALIDATED'
                       AND NOT (decided_by IS NULL AND type = 'EXPENSE' AND NOT imported AND NOT count_gap AND reversal_of_id IS NULL
                                AND fee_of_id IS NULL AND created_at > now() - interval '7 days'))
          INTO locked
          FROM cash_transaction WHERE id = OLD.transaction_id;
        IF locked THEN
            RAISE EXCEPTION 'Le justificatif d''une opération validée ou annulée ne se retire pas';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- La date d'un paiement ne change que pour un versement repris, à la confirmation de sa vraie date.
CREATE FUNCTION due_payment_date_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM cash_transaction WHERE id = NEW.cash_transaction_id AND imported) THEN
        RAISE EXCEPTION 'La date d''un paiement ne se modifie pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER due_payment_date_guard BEFORE UPDATE ON due_payment
    FOR EACH ROW WHEN (NEW.paid_on IS DISTINCT FROM OLD.paid_on) EXECUTE FUNCTION due_payment_date_guard();
