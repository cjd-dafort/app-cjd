-- SPEC 035, revue de sécurité : la modification d'une dépense enregistrée passe par la garde du mois clôturé, et son
-- justificatif ne quitte l'opération qu'en restant archivé.

-- Un changement de statut seul échapperait à cash_transaction_month_guard : toute modification date la ligne.
CREATE FUNCTION cash_recorded_edit_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.status = 'VALIDATED' AND OLD.decided_by IS NULL AND NEW.status = 'PENDING'
       AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
        RAISE EXCEPTION 'Une opération validée ne se modifie pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER cash_recorded_edit_guard BEFORE UPDATE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_recorded_edit_guard();

CREATE FUNCTION cash_receipt_archive_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id
       AND NEW.replaced_from IS DISTINCT FROM OLD.transaction_id
       AND EXISTS (SELECT 1 FROM cash_transaction WHERE id = OLD.transaction_id AND status = 'VALIDATED') THEN
        RAISE EXCEPTION 'Le justificatif d''une opération validée ou annulée ne se retire pas';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER cash_receipt_archive_guard BEFORE UPDATE ON cash_receipt
    FOR EACH ROW EXECUTE FUNCTION cash_receipt_archive_guard();
