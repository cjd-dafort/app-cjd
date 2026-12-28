-- SPEC 011.2 : recherche de la caisse sans accents ni majuscules, sur le libellé et le tiers.
-- Ajout seul : la version précédente de l'API ne lit ni n'écrit cette colonne, calculée par la base.
-- Même repli que le journal d'activité (V011_1), équivalent Java : mr.cjd.site.common.SearchFold.
ALTER TABLE cash_transaction
    ADD COLUMN search_text text
        GENERATED ALWAYS AS (audit_fold(label || ' ' || coalesce(payee, ''))) STORED;

COMMENT ON COLUMN cash_transaction.search_text IS 'Calculé : texte replié de la recherche, jamais écrit par l''API';
