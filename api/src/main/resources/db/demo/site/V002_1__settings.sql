-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Paramètres du site, seulement là où ils sont encore vides. Le logo est posé par V001_2.

UPDATE setting SET
    value = 'Club des Jeunes de Dafort',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'name_fr' AND value IS NULL;
UPDATE setting SET
    value = 'نادي شباب دافورت',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'name_ar' AND value IS NULL;
UPDATE setting SET
    value = 'FA 0100003',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'registration_receipt' AND value IS NULL;
UPDATE setting SET
    value = '2025-05-13',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'creation_date' AND value IS NULL;
UPDATE setting SET
    value = 'Nouakchott',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'headquarters_fr' AND value IS NULL;
UPDATE setting SET
    value = 'نواكشوط',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'headquarters_ar' AND value IS NULL;
UPDATE setting SET
    value = '49445821',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'main_phone' AND value IS NULL;
UPDATE setting SET
    value = '43780842',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'secondary_phone' AND value IS NULL;
UPDATE setting SET
    value = 'clubjd2025@gmail.com',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'email_public' AND value IS NULL;
UPDATE setting SET
    value = 'https://www.facebook.com/profile.php?id=61580293932699',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'facebook' AND value IS NULL;
UPDATE setting SET
    value = 'https://www.linkedin.com/company/club-des-jeunes-de-dafort/',
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'linkedin' AND value IS NULL;
