-- SPEC 038 : données réelles du club en recette (data-model.md). Structure seulement : aucune donnée du club ici.
-- Compatible avec l'API N-1 : colonnes avec valeur par défaut, contrainte du téléphone élargie.

ALTER TABLE cash_transaction
    ADD COLUMN imported      boolean NOT NULL DEFAULT false,
    ADD COLUMN date_pending  boolean NOT NULL DEFAULT false,
    ADD COLUMN date_group_id uuid    NULL,
    ADD CONSTRAINT cash_transaction_date_pending CHECK (NOT date_pending OR (imported AND type = 'INCOME'));
COMMENT ON COLUMN cash_transaction.imported IS 'Opération reprise des classeurs du club';
COMMENT ON COLUMN cash_transaction.date_pending IS 'Date provisoire : la vraie date reste à saisir, une seule fois';
COMMENT ON COLUMN cash_transaction.date_group_id IS 'Parts d''un même versement réparti sur plusieurs exercices';
CREATE INDEX cash_transaction_pending_date ON cash_transaction (date_pending) WHERE date_pending;
CREATE INDEX cash_transaction_date_group ON cash_transaction (date_group_id) WHERE date_group_id IS NOT NULL;

ALTER TABLE member ADD COLUMN phone_pending boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN member.phone_pending IS 'Membre repris sans téléphone : [À CONFIRMER]';
ALTER TABLE member DROP CONSTRAINT member_phone_required;
ALTER TABLE member ADD CONSTRAINT member_phone_required
    CHECK (phone IS NOT NULL OR anonymized_at IS NOT NULL OR phone_pending);

-- Droit d'entrée, distinct de la cotisation mensuelle. Nom arabe à relire par le bureau. Une catégorie du même nom déjà
-- créée par le club est gardée.
INSERT INTO cash_category (id, name_fr, name_ar, direction, system_code, created_at) VALUES
    ('00000000-0000-7013-8000-000000000012', 'Adhésion', 'رسوم الانضمام', 'INCOME', NULL, now())
ON CONFLICT DO NOTHING;

-- Un seul chargement par base.
CREATE TABLE club_data_import (
    id              smallint    PRIMARY KEY CHECK (id = 1),
    imported_at     timestamptz NOT NULL,
    imported_by     uuid        NOT NULL REFERENCES users (id),
    member_count    integer     NOT NULL CHECK (member_count >= 0),
    operation_count integer     NOT NULL CHECK (operation_count >= 0)
);

-- Garde d'immuabilité de V035_1, avec une transition de plus et les dépenses reprises exclues de la modification.
CREATE OR REPLACE FUNCTION cash_transaction_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Une opération de caisse ne se supprime jamais (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.status IN ('VALIDATED', 'CANCELLED') THEN
        -- Date réelle d'un versement repris : elle remplace la date provisoire, une seule fois, et rien d'autre ne change.
        IF OLD.status = 'VALIDATED' AND OLD.date_pending AND NOT NEW.date_pending
           -- search_text est calculé par la base après cette garde, depuis le libellé et le tiers, comparés ici.
           AND to_jsonb(NEW) - '{transaction_date,date_pending,updated_by,updated_at,version,search_text}'::text[]
             = to_jsonb(OLD) - '{transaction_date,date_pending,updated_by,updated_at,version,search_text}'::text[] THEN
            RETURN NEW;
        END IF;
        -- Modification d'une dépense enregistrée, par son auteur ; le mois clôturé a sa propre garde.
        IF OLD.status = 'VALIDATED' AND OLD.decided_by IS NULL AND OLD.type = 'EXPENSE' AND NOT OLD.count_gap
           AND NOT OLD.imported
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

-- Les marques de la reprise sont fixes ; seule la date à confirmer passe de vrai à faux, sur une opération validée.
CREATE FUNCTION cash_import_marks_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.imported <> OLD.imported OR NEW.date_group_id IS DISTINCT FROM OLD.date_group_id
       OR (NEW.date_pending AND NOT OLD.date_pending)
       OR (OLD.date_pending AND NOT NEW.date_pending AND NEW.status <> 'VALIDATED') THEN
        RAISE EXCEPTION 'Les marques d''une opération reprise ne se modifient pas (%).', OLD.id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER cash_import_marks_guard BEFORE UPDATE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_import_marks_guard();
