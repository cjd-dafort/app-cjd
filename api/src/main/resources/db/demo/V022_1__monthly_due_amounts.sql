-- SPEC 022 : montants par catégorie, adhésion au début de l'exercice et parts des deux paiements de démonstration.
-- Ne touche que les lignes [DÉMO] ; ne remplace jamais une ligne existante.

INSERT INTO due_scale_amount (fiscal_year, category, amount)
SELECT demo_fiscal_year(), c.category, 500
FROM (VALUES ('STUDENT'), ('ACTIVE_MEMBER'), ('BOARD'), ('SUPPORTER')) AS c (category)
WHERE EXISTS (SELECT 1 FROM due_scale WHERE fiscal_year = demo_fiscal_year())
ON CONFLICT DO NOTHING;

-- Les membres fictifs sont inscrits depuis le début de l'exercice : leurs mois échus sont dus ou payés.
UPDATE member
SET joined_on = make_date(demo_fiscal_year(), 9, 1)
WHERE name LIKE '[DÉMO]%'
  AND joined_on > make_date(demo_fiscal_year(), 9, 1);

-- 700 MRU = septembre (500) puis 200 sur octobre ; 2000 MRU = septembre à décembre (4 x 500).
INSERT INTO due_payment_month (payment_id, month, amount) VALUES
    ('01a27293-50c9-7d0f-b168-2b4403c430c2', 0, 500),
    ('01a27293-50c9-7d0f-b168-2b4403c430c2', 1, 200),
    ('01a27293-50db-79f1-be2b-5ac068136194', 0, 500),
    ('01a27293-50db-79f1-be2b-5ac068136194', 1, 500),
    ('01a27293-50db-79f1-be2b-5ac068136194', 2, 500),
    ('01a27293-50db-79f1-be2b-5ac068136194', 3, 500)
ON CONFLICT DO NOTHING;

INSERT INTO due_month (due_id, month, amount, origin, category) VALUES
    ('01a27293-50be-7c3e-85c9-5d86703887b3', 0, 500, 'SCALE', 'STUDENT'),
    ('01a27293-50be-7c3e-85c9-5d86703887b3', 1, 500, 'SCALE', 'STUDENT'),
    ('01a27293-50d8-7fee-a2af-d78fb2fe152a', 0, 500, 'SCALE', 'BOARD'),
    ('01a27293-50d8-7fee-a2af-d78fb2fe152a', 1, 500, 'SCALE', 'BOARD'),
    ('01a27293-50d8-7fee-a2af-d78fb2fe152a', 2, 500, 'SCALE', 'BOARD'),
    ('01a27293-50d8-7fee-a2af-d78fb2fe152a', 3, 500, 'SCALE', 'BOARD')
ON CONFLICT DO NOTHING;
