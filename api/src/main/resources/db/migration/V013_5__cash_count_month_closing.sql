-- SPEC 013.3 : contrôle de caisse (comptage des espèces) et clôture du mois. Compatible N-1 : colonne avec défaut,
-- contraintes élargies ; la garde des mois clôturés s'applique aussi à la version précédente de l'API.

-- Écart de caisse : seule recette qui attend une validation.
ALTER TABLE cash_transaction ADD COLUMN count_gap boolean NOT NULL DEFAULT false;
ALTER TABLE cash_transaction DROP CONSTRAINT cash_transaction_pending_expense;
ALTER TABLE cash_transaction ADD CONSTRAINT cash_transaction_pending_expense
    CHECK (status NOT IN ('PENDING', 'REJECTED') OR type = 'EXPENSE' OR (type = 'INCOME' AND count_gap));

ALTER TABLE cash_category DROP CONSTRAINT cash_category_system_code_check;
ALTER TABLE cash_category ADD CONSTRAINT cash_category_system_code_check
    CHECK (system_code IN ('DUE', 'COUNT_SHORTAGE', 'COUNT_SURPLUS'));

-- Identifiants fixes, comme en V013. Si le club a déjà créé une catégorie du même nom, la nôtre est précisée.
INSERT INTO cash_category (id, name_fr, name_ar, direction, system_code, created_at)
SELECT v.id::uuid,
       CASE WHEN EXISTS (SELECT 1 FROM cash_category c
                         WHERE c.direction = v.direction AND lower(btrim(c.name_fr)) = 'écart de caisse')
            THEN 'Écart de caisse (contrôle)' ELSE 'Écart de caisse' END,
       v.name_ar, v.direction, v.code, now()
FROM (VALUES
    ('00000000-0000-7013-8000-000000000101', 'عجز الصندوق', 'EXPENSE', 'COUNT_SHORTAGE'),
    ('00000000-0000-7013-8000-000000000102', 'فائض الصندوق', 'INCOME', 'COUNT_SURPLUS')
) AS v (id, name_ar, direction, code);

CREATE TABLE cash_count (
    id                  uuid        PRIMARY KEY,
    account_id          uuid        NOT NULL REFERENCES cash_account (id),
    theoretical_balance bigint      NOT NULL,
    counted_amount      bigint      NOT NULL CHECK (counted_amount >= 0),
    transaction_id      uuid        NULL UNIQUE REFERENCES cash_transaction (id),
    counted_by          uuid        NOT NULL REFERENCES users (id),
    counted_at          timestamptz NOT NULL,
    CONSTRAINT cash_count_gap CHECK ((counted_amount = theoretical_balance) = (transaction_id IS NULL))
);
CREATE INDEX cash_count_account ON cash_count (account_id, counted_at DESC);

CREATE TABLE cash_month_closing (
    month         date        PRIMARY KEY CHECK (extract(day FROM month) = 1),
    income        bigint      NOT NULL,
    expense       bigint      NOT NULL,
    balance       bigint      NOT NULL,
    pending_count integer     NOT NULL,
    closed_by     uuid        NOT NULL REFERENCES users (id),
    closed_at     timestamptz NOT NULL
);

CREATE FUNCTION cash_closing_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Un contrôle de caisse ou une clôture ne se modifie ni ne se supprime.'
        USING ERRCODE = 'check_violation';
END;
$$;
CREATE TRIGGER cash_count_guard BEFORE UPDATE OR DELETE ON cash_count
    FOR EACH ROW EXECUTE FUNCTION cash_closing_guard();
CREATE TRIGGER cash_month_closing_guard BEFORE UPDATE OR DELETE ON cash_month_closing
    FOR EACH ROW EXECUTE FUNCTION cash_closing_guard();

-- FR-004 : rien n'entre dans un mois clôturé (ni aucune date antérieure) et rien n'y est modifié, sauf une décision ou
-- une annulation. Verrou partagé : la clôture prend le même en exclusif (ClosingQueries.lockForClosing).
CREATE FUNCTION cash_transaction_month_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    closed_until date;
BEGIN
    IF TG_OP = 'UPDATE' AND (NEW.transaction_date, NEW.amount, NEW.account_id, NEW.type, NEW.label, NEW.count_gap)
           = (OLD.transaction_date, OLD.amount, OLD.account_id, OLD.type, OLD.label, OLD.count_gap)
       AND NEW.target_account_id IS NOT DISTINCT FROM OLD.target_account_id
       AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
       AND NEW.payee IS NOT DISTINCT FROM OLD.payee
       AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
        RETURN NEW;
    END IF;
    PERFORM pg_advisory_xact_lock_shared(13, 3);
    SELECT (max(month) + interval '1 month')::date INTO closed_until FROM cash_month_closing;
    IF NEW.transaction_date < closed_until OR (TG_OP = 'UPDATE' AND OLD.transaction_date < closed_until) THEN
        RAISE EXCEPTION 'Ce mois est clôturé : aucune opération ne peut y être ajoutée ni modifiée.'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER cash_transaction_month_guard BEFORE INSERT OR UPDATE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_transaction_month_guard();
