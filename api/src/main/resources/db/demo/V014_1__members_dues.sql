-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Trois membres [DÉMO], barème de l'exercice et deux paiements.

INSERT INTO member (id, name, phone, email, joined_on, status, left_at, notes, anonymized_at, search_key, created_by, created_at, updated_at, version, category) VALUES (
    '01a27293-506c-7025-9132-ad8f5391a623',
    '[DÉMO] Membre fictif A',
    '20000001',
    NULL,
    current_date,
    'ACTIVE',
    NULL,
    NULL,
    NULL,
    '[demo] membre fictif a',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    now(),
    0,
    'STUDENT')
ON CONFLICT DO NOTHING;

INSERT INTO member (id, name, phone, email, joined_on, status, left_at, notes, anonymized_at, search_key, created_by, created_at, updated_at, version, category) VALUES (
    '01a27293-5085-73af-89fc-000e49f69fb9',
    '[DÉMO] Membre fictif B',
    '20000002',
    NULL,
    current_date,
    'ACTIVE',
    NULL,
    NULL,
    NULL,
    '[demo] membre fictif b',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    now(),
    0,
    'ACTIVE_MEMBER')
ON CONFLICT DO NOTHING;

INSERT INTO member (id, name, phone, email, joined_on, status, left_at, notes, anonymized_at, search_key, created_by, created_at, updated_at, version, category) VALUES (
    '01a27293-5097-717a-8999-0928e64bea42',
    '[DÉMO] Membre fictif C',
    '20000003',
    NULL,
    current_date,
    'ACTIVE',
    NULL,
    NULL,
    NULL,
    '[demo] membre fictif c',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    now(),
    0,
    'BOARD')
ON CONFLICT DO NOTHING;

INSERT INTO due_scale (fiscal_year, amount, updated_by, updated_at, version, grace_days) VALUES (
    demo_fiscal_year(),
    500,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    0,
    30)
ON CONFLICT DO NOTHING;

INSERT INTO due (id, member_id, fiscal_year, custom_amount, custom_reason, version) VALUES (
    '01a27293-50be-7c3e-85c9-5d86703887b3',
    '01a27293-506c-7025-9132-ad8f5391a623',
    demo_fiscal_year(),
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO due (id, member_id, fiscal_year, custom_amount, custom_reason, version) VALUES (
    '01a27293-50d8-7fee-a2af-d78fb2fe152a',
    '01a27293-5097-717a-8999-0928e64bea42',
    demo_fiscal_year(),
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO cash_transaction (id, type, transaction_date, amount, account_id, target_account_id, category_id, label, payee, status, created_by, created_at, updated_by, updated_at, decided_by, decided_at, reject_reason, cancelled_by, cancelled_at, cancel_reason, reversal_of_id, version) VALUES (
    '01a27293-50c8-7472-83c3-a60933616dd3',
    'INCOME',
    current_date,
    700,
    '01a27293-499b-79f7-9784-30aeb4224cde',
    NULL,
    '00000000-0000-7013-8000-000000000002',
    'Cotisation ' || demo_fiscal_year() || '-' || (demo_fiscal_year() + 1),
    NULL,
    'VALIDATED',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO cash_transaction (id, type, transaction_date, amount, account_id, target_account_id, category_id, label, payee, status, created_by, created_at, updated_by, updated_at, decided_by, decided_at, reject_reason, cancelled_by, cancelled_at, cancel_reason, reversal_of_id, version) VALUES (
    '01a27293-50da-7c1d-8158-2a2b58a84f3c',
    'INCOME',
    current_date,
    2000,
    '01a27293-499b-79f7-9784-30aeb4224cde',
    NULL,
    '00000000-0000-7013-8000-000000000002',
    'Cotisation ' || demo_fiscal_year() || '-' || (demo_fiscal_year() + 1),
    NULL,
    'VALIDATED',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO due_payment (id, due_id, cash_transaction_id, amount, paid_on, recorded_by, recorded_at) VALUES (
    '01a27293-50c9-7d0f-b168-2b4403c430c2',
    '01a27293-50be-7c3e-85c9-5d86703887b3',
    '01a27293-50c8-7472-83c3-a60933616dd3',
    700,
    current_date,
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO due_payment (id, due_id, cash_transaction_id, amount, paid_on, recorded_by, recorded_at) VALUES (
    '01a27293-50db-79f1-be2b-5ac068136194',
    '01a27293-50d8-7fee-a2af-d78fb2fe152a',
    '01a27293-50da-7c1d-8158-2a2b58a84f3c',
    2000,
    current_date,
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

