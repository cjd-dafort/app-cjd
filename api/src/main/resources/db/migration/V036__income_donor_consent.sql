-- SPEC 013.4 : choix du donateur d'un don. Valeur par défaut « faux » : l'API précédente insère sans ces colonnes.
ALTER TABLE cash_transaction
    ADD COLUMN donor_anonymous   boolean NOT NULL DEFAULT false,
    ADD COLUMN donor_name_public boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT cash_transaction_donor_income
        CHECK (type = 'INCOME' OR NOT (donor_anonymous OR donor_name_public)),
    ADD CONSTRAINT cash_transaction_donor_exclusive CHECK (NOT (donor_anonymous AND donor_name_public)),
    ADD CONSTRAINT cash_transaction_donor_anonymous CHECK (NOT donor_anonymous OR payee IS NULL),
    ADD CONSTRAINT cash_transaction_donor_named CHECK (NOT donor_name_public OR payee IS NOT NULL);

-- Recueilli à la saisie, l'accord ne change plus ensuite.
CREATE FUNCTION cash_donor_choice_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.donor_anonymous <> OLD.donor_anonymous OR NEW.donor_name_public <> OLD.donor_name_public THEN
        RAISE EXCEPTION 'Le choix du donateur ne se modifie pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER cash_donor_choice_guard BEFORE UPDATE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_donor_choice_guard();
