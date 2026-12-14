-- Test SPEC 025 : lot ajouté par une spec ultérieure.
INSERT INTO message (id, name, contact, contact_type, profile, text, language, received_at, copy_status, search_text)
VALUES ('01a27292-0000-7000-8000-0000000e0001', '[TEST] Lot ajouté', 'lot@example.test', 'EMAIL', 'DONOR',
        'Message d''un lot ajouté plus tard, modifié.', 'FR', now(), 'SKIPPED', 'lot ajoute')
ON CONFLICT DO NOTHING;
