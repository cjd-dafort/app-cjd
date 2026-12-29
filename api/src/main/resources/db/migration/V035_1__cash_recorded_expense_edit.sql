-- SPEC 035 (BO-PC-Operation-Detail, amendement ADR-0007) : une dépense « Enregistrée » (comptée sans décision d'un
-- administrateur) reste modifiable 7 jours par son auteur. Tout le reste demeure immuable.
CREATE OR REPLACE FUNCTION cash_transaction_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Une opération de caisse ne se supprime jamais (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.status IN ('VALIDATED', 'CANCELLED') THEN
        -- Modification d'une dépense enregistrée, par son auteur ; le mois clôturé a sa propre garde.
        IF OLD.status = 'VALIDATED' AND OLD.decided_by IS NULL AND OLD.type = 'EXPENSE' AND NOT OLD.count_gap
           AND OLD.reversal_of_id IS NULL AND OLD.fee_of_id IS NULL AND OLD.created_at > now() - interval '7 days'
           AND NEW.id = OLD.id AND NEW.type = OLD.type AND NEW.count_gap = OLD.count_gap
           AND NEW.created_by = OLD.created_by AND NEW.created_at = OLD.created_at
           AND NEW.reversal_of_id IS NULL AND NEW.fee_of_id IS NULL
           AND NEW.status IN ('VALIDATED', 'PENDING') AND NEW.updated_by = OLD.created_by
           AND NEW.decided_by IS NULL AND NEW.decided_at IS NULL AND NEW.reject_reason IS NULL
           AND NEW.cancelled_by IS NULL AND NEW.cancelled_at IS NULL AND NEW.cancel_reason IS NULL THEN
            RETURN NEW;
        END IF;
        IF NEW.id = OLD.id AND NEW.count_gap = OLD.count_gap
           AND NEW.type = OLD.type AND NEW.transaction_date = OLD.transaction_date AND NEW.amount = OLD.amount
           AND NEW.account_id = OLD.account_id
           AND NEW.target_account_id IS NOT DISTINCT FROM OLD.target_account_id
           AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
           AND NEW.label = OLD.label AND NEW.payee IS NOT DISTINCT FROM OLD.payee
           AND NEW.created_by = OLD.created_by AND NEW.created_at = OLD.created_at
           AND NEW.updated_by IS NOT DISTINCT FROM OLD.updated_by
           AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at
           AND NEW.reject_reason IS NOT DISTINCT FROM OLD.reject_reason
           AND NEW.reversal_of_id IS NOT DISTINCT FROM OLD.reversal_of_id
           AND NEW.fee_of_id IS NOT DISTINCT FROM OLD.fee_of_id THEN
            -- Annulation d'une opération validée (contre-passation).
            IF OLD.status = 'VALIDATED' AND NEW.status = 'CANCELLED'
               AND NEW.decided_by IS NOT DISTINCT FROM OLD.decided_by
               AND NEW.decided_at IS NOT DISTINCT FROM OLD.decided_at THEN
                RETURN NEW;
            END IF;
            -- Annulation d'une validation : elle ne concerne qu'une opération qui avait attendu une décision.
            IF OLD.status = 'VALIDATED' AND NEW.status = 'PENDING'
               AND OLD.decided_by IS NOT NULL AND OLD.reversal_of_id IS NULL
               -- Borne large : le délai exact reste celui de l'application.
               AND OLD.decided_at > now() - interval '1 minute'
               AND NEW.decided_by IS NULL AND NEW.decided_at IS NULL
               AND NEW.cancelled_by IS NULL AND NEW.cancelled_at IS NULL AND NEW.cancel_reason IS NULL THEN
                RETURN NEW;
            END IF;
        END IF;
        RAISE EXCEPTION 'Une opération validée ne se modifie pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

-- Le justificatif d'une dépense encore modifiable peut être remplacé ; l'ancien reste archivé.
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
                       AND NOT (decided_by IS NULL AND type = 'EXPENSE' AND NOT count_gap AND reversal_of_id IS NULL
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
