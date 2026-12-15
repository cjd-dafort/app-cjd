-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Fonctions d'appui des lots suivants et comptes de démonstration.

CREATE OR REPLACE FUNCTION demo_media(name text, media_slot text) RETURNS uuid
    LANGUAGE sql STABLE AS $$
    SELECT id FROM media WHERE original_name = name AND slot = media_slot ORDER BY created_at LIMIT 1
$$;

-- Exercice en cours (septembre à août), comme le script de la SPEC 020.
CREATE OR REPLACE FUNCTION demo_fiscal_year() RETURNS integer
    LANGUAGE sql STABLE AS $$
    SELECT extract(year FROM current_date)::int - CASE WHEN extract(month FROM current_date) >= 9 THEN 0 ELSE 1 END
$$;

-- Jour donné du mois en cours, ramené à aujourd'hui s'il n'est pas encore passé.
CREATE OR REPLACE FUNCTION demo_this_month(day integer) RETURNS date
    LANGUAGE sql STABLE AS $$
    SELECT least(date_trunc('month', current_date)::date + (day - 1), current_date)
$$;

-- Auteur des données de démonstration : désactivé, il ne peut pas se connecter (aucun administrateur créé).
INSERT INTO users (id, email, name, role, status, password_hash, last_activity, created_at, updated_at, updated_by) VALUES (
    '01a27292-0000-7000-8000-00000000de00',
    'auteur-demo@cjd.local',
    '[DÉMO] Auteur des données',
    'TREASURER',
    'DISABLED',
    NULL,
    NULL,
    now(),
    now(),
    NULL)
ON CONFLICT DO NOTHING;
-- Trésorier de démonstration (SPEC 013) : auteur des dépenses que l'auteur des données valide. Désactivé : personne
-- ne peut s'y connecter (revue sécurité) ; ne jamais le réactiver ni le réaffecter.
INSERT INTO users (id, email, name, role, status, password_hash, last_activity, created_at, updated_at, updated_by) VALUES (
    '01a27293-4a40-78c4-a320-57c8f130ecac',
    'tresorier-demo@cjd.local',
    '[DÉMO] Trésorier',
    'TREASURER',
    'DISABLED',
    NULL,
    NULL,
    now(),
    now(),
    NULL)
ON CONFLICT DO NOTHING;
