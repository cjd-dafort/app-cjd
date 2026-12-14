-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Trois messages de test, repérés « [TEST] ».

INSERT INTO message (id, name, contact, contact_type, profile, text, language, status, internal_note, note_updated_by, note_updated_at, received_at, read_at, handled_by, handled_at, copy_status, copy_attempts, copy_next_attempt_at, search_text) VALUES (
    '4f3dde0f-d6d6-4fd2-aa13-7a653f338de9',
    '[TEST] Parent d’élève',
    'parent.test@example.test',
    'EMAIL',
    'PARENT_OR_STUDENT',
    'Bonjour, à partir de quand commencent les cours de soutien pour la 6AF ? Merci.',
    'FR',
    'NEW',
    NULL,
    NULL,
    NULL,
    now(),
    NULL,
    NULL,
    NULL,
    'SKIPPED',
    0,
    NULL,
    '[test] parent d’eleve bonjour, a partir de quand commencent les cours de soutien pour la 6af ? merci.')
ON CONFLICT DO NOTHING;

INSERT INTO message (id, name, contact, contact_type, profile, text, language, status, internal_note, note_updated_by, note_updated_at, received_at, read_at, handled_by, handled_at, copy_status, copy_attempts, copy_next_attempt_at, search_text) VALUES (
    '97e7d800-96ea-4003-bcb4-c94c5cc39e0f',
    '[TEST] متبرع',
    'donateur.test@example.test',
    'EMAIL',
    'DONOR',
    'السلام عليكم، كيف يمكنني دعم النادي من الخارج عبر بنكيلي؟ شكرًا لكم.',
    'AR',
    'NEW',
    NULL,
    NULL,
    NULL,
    now(),
    NULL,
    NULL,
    NULL,
    'SKIPPED',
    0,
    NULL,
    '[test] متبرع السلام عليكم، كيف يمكنني دعم النادي من الخارج عبر بنكيلي؟ شكرا لكم.')
ON CONFLICT DO NOTHING;

INSERT INTO message (id, name, contact, contact_type, profile, text, language, status, internal_note, note_updated_by, note_updated_at, received_at, read_at, handled_by, handled_at, copy_status, copy_attempts, copy_next_attempt_at, search_text) VALUES (
    '04ea2095-5f7d-4f17-b936-bc82b5210471',
    '[TEST] ONG partenaire',
    '+22222334455',
    'PHONE',
    'NGO_OR_FUNDER',
    'Nous souhaitons échanger sur un partenariat autour du soutien scolaire à Dafort.',
    'FR',
    'NEW',
    NULL,
    NULL,
    NULL,
    now(),
    NULL,
    NULL,
    NULL,
    'SKIPPED',
    0,
    NULL,
    '[test] ong partenaire nous souhaitons echanger sur un partenariat autour du soutien scolaire a dafort.')
ON CONFLICT DO NOTHING;

