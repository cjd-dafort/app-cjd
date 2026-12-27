-- SPEC 011.3, R-04 : une validation faite par erreur s'annule pendant quelques secondes. La garde d'immuabilité
-- (SPEC 013, FR-006) admet en plus VALIDATED -> PENDING, à condition que seuls le statut, la décision et la version
-- changent. L'auteur, le délai et le mois clôturé sont contrôlés par l'application.
CREATE OR REPLACE FUNCTION cash_transaction_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Une opération de caisse ne se supprime jamais (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.status IN ('VALIDATED', 'CANCELLED') THEN
        IF NEW.type = OLD.type AND NEW.transaction_date = OLD.transaction_date AND NEW.amount = OLD.amount
           AND NEW.account_id = OLD.account_id
           AND NEW.target_account_id IS NOT DISTINCT FROM OLD.target_account_id
           AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
           AND NEW.label = OLD.label AND NEW.payee IS NOT DISTINCT FROM OLD.payee
           AND NEW.created_by = OLD.created_by AND NEW.created_at = OLD.created_at
           AND NEW.updated_by IS NOT DISTINCT FROM OLD.updated_by
           AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at
           AND NEW.reject_reason IS NOT DISTINCT FROM OLD.reject_reason
           AND NEW.reversal_of_id IS NOT DISTINCT FROM OLD.reversal_of_id THEN
            -- Annulation d'une opération validée (contre-passation).
            IF OLD.status = 'VALIDATED' AND NEW.status = 'CANCELLED'
               AND NEW.decided_by IS NOT DISTINCT FROM OLD.decided_by
               AND NEW.decided_at IS NOT DISTINCT FROM OLD.decided_at THEN
                RETURN NEW;
            END IF;
            -- Annulation d'une validation : elle ne concerne qu'une opération qui avait attendu une décision.
            IF OLD.status = 'VALIDATED' AND NEW.status = 'PENDING'
               AND OLD.decided_by IS NOT NULL AND OLD.reversal_of_id IS NULL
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
