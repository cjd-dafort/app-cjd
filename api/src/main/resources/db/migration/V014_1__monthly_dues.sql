-- SPEC 014 (maquette « BO · Cotisations ») : la cotisation est mensuelle. Le barème porte la mensualité de l'exercice
-- et un délai de grâce (jours après le 1er du mois) au-delà duquel un mois impayé est « dû ». Les membres reçoivent une
-- catégorie facultative. Aucune donnée insérée.

ALTER TABLE due_scale DROP CONSTRAINT due_scale_deadline_in_year;
ALTER TABLE due_scale DROP COLUMN deadline;
ALTER TABLE due_scale ADD COLUMN grace_days integer NOT NULL DEFAULT 30 CHECK (grace_days BETWEEN 0 AND 30);
COMMENT ON COLUMN due_scale.amount IS 'Mensualité en MRU';
COMMENT ON COLUMN due.custom_amount IS 'Mensualité particulière en MRU (0 = exempté)';

ALTER TABLE member ADD COLUMN category text NULL
    CHECK (category IN ('STUDENT', 'ACTIVE_MEMBER', 'BOARD', 'SUPPORTER'));
