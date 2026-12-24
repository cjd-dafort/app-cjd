-- SPEC 013.1 : numéro d'opération « OP-AAAA-NNNN » (AAAA = exercice, bascule au 1er septembre) et trace des
-- modifications (ancienne et nouvelle valeur). Le numéro est posé par la base : la version précédente de l'API, qui ne
-- connaît pas ces colonnes, en reçoit un elle aussi.

ALTER TABLE cash_transaction ADD COLUMN number_year int, ADD COLUMN number_seq int;

CREATE TABLE cash_operation_counter (
    fiscal_year int PRIMARY KEY,
    last_number int NOT NULL
);

-- Reprise de l'existant, dans l'ordre de saisie. Le déclencheur d'immuabilité est suspendu le temps de numéroter
-- (transaction unique de migration) ; aucune autre colonne n'est touchée.
ALTER TABLE cash_transaction DISABLE TRIGGER cash_transaction_guard;

WITH numbered AS (
    SELECT id, fiscal_year, row_number() OVER (PARTITION BY fiscal_year ORDER BY created_at, id) AS seq
    FROM (SELECT id, created_at,
                 (extract(year FROM transaction_date)
                     - CASE WHEN extract(month FROM transaction_date) < 9 THEN 1 ELSE 0 END)::int AS fiscal_year
          FROM cash_transaction) t
)
UPDATE cash_transaction c SET number_year = n.fiscal_year, number_seq = n.seq FROM numbered n WHERE c.id = n.id;

ALTER TABLE cash_transaction ENABLE TRIGGER cash_transaction_guard;

INSERT INTO cash_operation_counter (fiscal_year, last_number)
SELECT number_year, max(number_seq) FROM cash_transaction GROUP BY number_year;

CREATE UNIQUE INDEX cash_transaction_number ON cash_transaction (number_year, number_seq);

CREATE FUNCTION cash_transaction_assign_number() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.number_year := (extract(year FROM NEW.transaction_date)
        - CASE WHEN extract(month FROM NEW.transaction_date) < 9 THEN 1 ELSE 0 END)::int;
    INSERT INTO cash_operation_counter (fiscal_year, last_number) VALUES (NEW.number_year, 1)
    ON CONFLICT (fiscal_year) DO UPDATE SET last_number = cash_operation_counter.last_number + 1
    RETURNING last_number INTO NEW.number_seq;
    RETURN NEW;
END;
$$;

CREATE TRIGGER cash_transaction_assign_number
    BEFORE INSERT ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_transaction_assign_number();

CREATE FUNCTION cash_transaction_number_fixed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.number_year IS DISTINCT FROM OLD.number_year OR NEW.number_seq IS DISTINCT FROM OLD.number_seq THEN
        RAISE EXCEPTION 'Le numéro d''une opération ne change pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER cash_transaction_number_fixed
    BEFORE UPDATE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_transaction_number_fixed();

CREATE TABLE cash_transaction_change (
    id             uuid PRIMARY KEY DEFAULT uuidv7(),
    transaction_id uuid        NOT NULL REFERENCES cash_transaction (id),
    changed_at     timestamptz NOT NULL,
    field          text        NOT NULL
        CHECK (field IN ('AMOUNT', 'DATE', 'ACCOUNT', 'CATEGORY', 'LABEL', 'PAYEE', 'RECEIPT')),
    old_value      text,
    new_value      text
);

CREATE INDEX cash_transaction_change_transaction ON cash_transaction_change (transaction_id, changed_at);

CREATE FUNCTION cash_transaction_change_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'La trace des modifications ne se modifie ni ne se supprime.' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER cash_transaction_change_guard
    BEFORE UPDATE OR DELETE ON cash_transaction_change
    FOR EACH ROW EXECUTE FUNCTION cash_transaction_change_guard();
