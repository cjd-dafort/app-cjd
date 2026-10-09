-- ADR-0008 : identifiants en anglais (tables, colonnes, valeurs d'énumération, clés JSON stockées).
-- Les migrations V000 à V004 restent telles quelles (elles sont appliquées) ; celle-ci renomme le schéma qu'elles créent.
-- Les valeurs de données (clés de paramètres, actions du journal…) sont migrées avec le schéma.

-- 1. Tables ---------------------------------------------------------------------------------------------------------
ALTER TABLE utilisateur RENAME TO users;
ALTER TABLE jeton_connexion RENAME TO login_token;
ALTER TABLE journal RENAME TO audit_log;
ALTER TABLE parametre RENAME TO setting;
ALTER TABLE accroche RENAME TO hero;
ALTER SEQUENCE journal_id_seq RENAME TO audit_log_id_seq;

-- 2. Colonnes -------------------------------------------------------------------------------------------------------
ALTER TABLE users RENAME COLUMN nom TO name;
ALTER TABLE users RENAME COLUMN statut TO status;
ALTER TABLE users RENAME COLUMN mot_de_passe_hash TO password_hash;
ALTER TABLE users RENAME COLUMN derniere_activite TO last_activity;

ALTER TABLE login_token RENAME COLUMN utilisateur_id TO user_id;
ALTER TABLE login_token RENAME COLUMN jeton_hash TO token_hash;
ALTER TABLE login_token RENAME COLUMN expire_le TO expires_at;
ALTER TABLE login_token RENAME COLUMN utilise_le TO used_at;

ALTER TABLE audit_log RENAME COLUMN utilisateur_id TO user_id;
ALTER TABLE audit_log RENAME COLUMN type_contenu TO content_type;
ALTER TABLE audit_log RENAME COLUMN contenu_id TO content_id;
ALTER TABLE audit_log RENAME COLUMN libelle TO label;
ALTER TABLE audit_log RENAME COLUMN cree_le TO created_at;

ALTER TABLE setting RENAME COLUMN cle TO key;
ALTER TABLE setting RENAME COLUMN groupe TO group_name;
ALTER TABLE setting RENAME COLUMN obligatoire TO required;
ALTER TABLE setting RENAME COLUMN sensible TO sensitive;
ALTER TABLE setting RENAME COLUMN repere TO placeholder;
ALTER TABLE setting RENAME COLUMN valeur TO value;
ALTER TABLE setting RENAME COLUMN modifie_par TO updated_by;
ALTER TABLE setting RENAME COLUMN modifie_le TO updated_at;

ALTER TABLE media RENAME COLUMN nom_origine TO original_name;
ALTER TABLE media RENAME COLUMN emplacement TO slot;
ALTER TABLE media RENAME COLUMN largeur TO width;
ALTER TABLE media RENAME COLUMN hauteur TO height;
ALTER TABLE media RENAME COLUMN poids TO weight;
ALTER TABLE media RENAME COLUMN cle_original TO original_key;
ALTER TABLE media RENAME COLUMN recadrage TO crop;
ALTER TABLE media RENAME COLUMN variantes TO variants;
ALTER TABLE media RENAME COLUMN inutilise_depuis TO unused_since;
ALTER TABLE media RENAME COLUMN televerse_par TO uploaded_by;

ALTER TABLE hero RENAME COLUMN titre_fr TO title_fr;
ALTER TABLE hero RENAME COLUMN titre_ar TO title_ar;
ALTER TABLE hero RENAME COLUMN mot_valeur_fr TO highlighted_word_fr;
ALTER TABLE hero RENAME COLUMN mot_valeur_ar TO highlighted_word_ar;
ALTER TABLE hero RENAME COLUMN bouton1_fr TO button1_fr;
ALTER TABLE hero RENAME COLUMN bouton1_ar TO button1_ar;
ALTER TABLE hero RENAME COLUMN bouton2_fr TO button2_fr;
ALTER TABLE hero RENAME COLUMN bouton2_ar TO button2_ar;
ALTER TABLE hero RENAME COLUMN brouillon TO draft;
ALTER TABLE hero RENAME COLUMN statut TO status;
ALTER TABLE hero RENAME COLUMN modifie_par TO updated_by;
ALTER TABLE hero RENAME COLUMN modifie_le TO updated_at;
ALTER TABLE hero RENAME COLUMN publie_par TO published_by;
ALTER TABLE hero RENAME COLUMN publie_le TO published_at;

-- 3. Contraintes CHECK : supprimées (leurs valeurs changent), puis recréées plus bas ------------------------------------
DO $$
DECLARE c record;
BEGIN
    FOR c IN
        SELECT conrelid::regclass::text AS tbl, conname
        FROM pg_constraint
        WHERE contype = 'c' AND conrelid IN ('users'::regclass, 'login_token'::regclass, 'setting'::regclass,
                                             'media'::regclass, 'hero'::regclass)
    LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', c.tbl, c.conname);
    END LOOP;
END $$;

-- 4. Valeurs --------------------------------------------------------------------------------------------------------
UPDATE users SET role = 'EDITOR' WHERE role = 'EDITEUR';
UPDATE users SET status = CASE status WHEN 'INVITE' THEN 'INVITED' WHEN 'ACTIF' THEN 'ACTIVE' WHEN 'DESACTIVE' THEN 'DISABLED' END;

UPDATE login_token SET type = CASE type WHEN 'CONNEXION' THEN 'LOGIN' WHEN 'REINITIALISATION' THEN 'PASSWORD_RESET' ELSE type END;

UPDATE setting SET group_name = CASE group_name WHEN 'DONS' THEN 'DONATIONS' WHEN 'RESEAUX' THEN 'SOCIAL' ELSE group_name END,
                   type = CASE type WHEN 'TELEPHONE' THEN 'PHONE' WHEN 'TEXTE' THEN 'TEXT' ELSE type END,
                   key = CASE key
                       WHEN 'don_bankily' THEN 'donation_bankily'
                       WHEN 'don_masrvi' THEN 'donation_masrvi'
                       WHEN 'don_beneficiaire' THEN 'donation_beneficiary'
                       WHEN 'tel_principal' THEN 'main_phone'
                       WHEN 'tel_secondaire' THEN 'secondary_phone'
                       WHEN 'siege_fr' THEN 'headquarters_fr'
                       WHEN 'siege_ar' THEN 'headquarters_ar'
                       WHEN 'nom_fr' THEN 'name_fr'
                       WHEN 'nom_ar' THEN 'name_ar'
                       WHEN 'recepisse' THEN 'registration_receipt'
                       WHEN 'date_creation' THEN 'creation_date'
                       WHEN 'email_destinataire_messages' THEN 'messages_recipient_email'
                       ELSE key END;

UPDATE media SET slot = CASE slot
        WHEN 'ACCROCHE' THEN 'HERO' WHEN 'ACTUALITE' THEN 'NEWS'
        WHEN 'LOGO_CLUB' THEN 'CLUB_LOGO' WHEN 'LOGO_PARTENAIRE' THEN 'PARTNER_LOGO' ELSE slot END,
    original_key = regexp_replace(original_key, '^prive/', 'private/');
-- Les clés stockées sur disque suivent : déplacer le dossier {racine}/prive en {racine}/private (voir ADR-0008).

UPDATE media SET variants = COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
                'width', (e ->> 'largeur')::int, 'height', (e ->> 'hauteur')::int, 'format', e ->> 'format',
                'key', e ->> 'cle', 'weight', (e ->> 'poids')::int) ORDER BY ord)
    FROM jsonb_array_elements(variants) WITH ORDINALITY AS t (e, ord)), '[]'::jsonb);
UPDATE media SET crop = jsonb_build_object('x', crop -> 'x', 'y', crop -> 'y', 'w', crop -> 'l', 'h', crop -> 'h')
WHERE crop IS NOT NULL;

UPDATE hero SET status = CASE status WHEN 'BROUILLON' THEN 'DRAFT' WHEN 'PUBLIE' THEN 'PUBLISHED'
                                     WHEN 'PUBLIE_MODIFIE' THEN 'PUBLISHED_MODIFIED' END;
UPDATE hero SET draft = jsonb_strip_nulls(jsonb_build_object(
        'title', draft -> 'titre', 'highlightedWord', draft -> 'motValeur', 'intro', draft -> 'intro',
        'button1', draft -> 'bouton1', 'button2', draft -> 'bouton2', 'photoId', draft -> 'photoId'))
WHERE draft IS NOT NULL;

UPDATE audit_log SET
    action = CASE action
        WHEN 'CONNEXION' THEN 'LOGIN'
        WHEN 'RENVOI_INVITATION' THEN 'INVITATION_RESENT'
        WHEN 'CHANGEMENT_ROLE' THEN 'ROLE_CHANGED'
        WHEN 'DESACTIVATION' THEN 'ACCOUNT_DISABLED'
        WHEN 'REACTIVATION' THEN 'ACCOUNT_REACTIVATED'
        WHEN 'CHANGEMENT_MOT_DE_PASSE' THEN 'PASSWORD_CHANGED'
        WHEN 'PARAMETRE_MODIFIE' THEN 'SETTING_UPDATED'
        WHEN 'accroche.enregistree' THEN 'hero.saved'
        WHEN 'accroche.publiee' THEN 'hero.published'
        WHEN 'media.envoye' THEN 'media.uploaded'
        WHEN 'media.recadre' THEN 'media.cropped'
        WHEN 'media.decrit' THEN 'media.described'
        WHEN 'media.supprime' THEN 'media.deleted'
        WHEN 'media.nettoye' THEN 'media.cleaned'
        ELSE action END,
    content_id = CASE WHEN content_type = 'parametre' THEN CASE content_id
        WHEN 'don_bankily' THEN 'donation_bankily'
        WHEN 'don_masrvi' THEN 'donation_masrvi'
        WHEN 'don_beneficiaire' THEN 'donation_beneficiary'
        WHEN 'tel_principal' THEN 'main_phone'
        WHEN 'tel_secondaire' THEN 'secondary_phone'
        WHEN 'siege_fr' THEN 'headquarters_fr'
        WHEN 'siege_ar' THEN 'headquarters_ar'
        WHEN 'nom_fr' THEN 'name_fr'
        WHEN 'nom_ar' THEN 'name_ar'
        WHEN 'recepisse' THEN 'registration_receipt'
        WHEN 'date_creation' THEN 'creation_date'
        WHEN 'email_destinataire_messages' THEN 'messages_recipient_email'
        ELSE content_id END
        ELSE content_id END,
    content_type = CASE content_type
        WHEN 'UTILISATEUR' THEN 'USER' WHEN 'parametre' THEN 'setting' WHEN 'ACCROCHE' THEN 'HERO' ELSE content_type END;

-- 5. Contraintes CHECK recréées ---------------------------------------------------------------------------------------
ALTER TABLE users
    ADD CONSTRAINT users_name_check CHECK (char_length(name) BETWEEN 1 AND 100),
    ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'EDITOR')),
    ADD CONSTRAINT users_status_check CHECK (status IN ('INVITED', 'ACTIVE', 'DISABLED')),
    ADD CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)));

ALTER TABLE login_token
    ADD CONSTRAINT login_token_type_check CHECK (type IN ('LOGIN', 'INVITATION', 'PASSWORD_RESET'));

ALTER TABLE setting
    ADD CONSTRAINT setting_group_name_check CHECK (group_name IN ('DONATIONS', 'CONTACT', 'ASSOCIATION', 'SOCIAL')),
    ADD CONSTRAINT setting_type_check CHECK (type IN ('PHONE', 'EMAIL', 'URL', 'TEXT', 'DATE', 'IMAGE')),
    ADD CONSTRAINT setting_value_check CHECK (value IS NULL OR btrim(value) <> '');

ALTER TABLE media
    ADD CONSTRAINT media_type_mime_check CHECK (type_mime IN ('image/jpeg', 'image/png', 'image/webp', 'image/svg+xml')),
    ADD CONSTRAINT media_slot_check CHECK (slot IN ('HERO', 'ACTION', 'NEWS', 'PORTRAIT', 'CLUB_LOGO', 'PARTNER_LOGO')),
    ADD CONSTRAINT media_dimensions CHECK (width >= 0 AND height >= 0 AND weight > 0 AND weight <= 15728640),
    -- FR-008 : le SVG est réservé au logo du club et aux logos de partenaires.
    ADD CONSTRAINT media_svg_logos CHECK (type_mime <> 'image/svg+xml' OR slot IN ('CLUB_LOGO', 'PARTNER_LOGO'));

ALTER TABLE hero
    ADD CONSTRAINT hero_id_check CHECK (id = 1),
    ADD CONSTRAINT hero_title_fr_check CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 90)),
    ADD CONSTRAINT hero_title_ar_check CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 90)),
    ADD CONSTRAINT hero_highlighted_word_fr_check CHECK (highlighted_word_fr IS NULL OR (btrim(highlighted_word_fr) <> '' AND char_length(highlighted_word_fr) <= 90)),
    ADD CONSTRAINT hero_highlighted_word_ar_check CHECK (highlighted_word_ar IS NULL OR (btrim(highlighted_word_ar) <> '' AND char_length(highlighted_word_ar) <= 90)),
    ADD CONSTRAINT hero_intro_fr_check CHECK (intro_fr IS NULL OR (btrim(intro_fr) <> '' AND char_length(intro_fr) <= 220)),
    ADD CONSTRAINT hero_intro_ar_check CHECK (intro_ar IS NULL OR (btrim(intro_ar) <> '' AND char_length(intro_ar) <= 220)),
    ADD CONSTRAINT hero_button1_fr_check CHECK (button1_fr IS NULL OR (btrim(button1_fr) <> '' AND char_length(button1_fr) <= 24)),
    ADD CONSTRAINT hero_button1_ar_check CHECK (button1_ar IS NULL OR (btrim(button1_ar) <> '' AND char_length(button1_ar) <= 24)),
    ADD CONSTRAINT hero_button2_fr_check CHECK (button2_fr IS NULL OR (btrim(button2_fr) <> '' AND char_length(button2_fr) <= 24)),
    ADD CONSTRAINT hero_button2_ar_check CHECK (button2_ar IS NULL OR (btrim(button2_ar) <> '' AND char_length(button2_ar) <= 24)),
    ADD CONSTRAINT hero_status_check CHECK (status IN ('DRAFT', 'PUBLISHED', 'PUBLISHED_MODIFIED'));

-- 6. Noms des clés, unicités et index -----------------------------------------------------------------------------------
DO $$
DECLARE
    c record;
    new_name text;
    pairs text[][] := ARRAY[
        ['utilisateur_id', 'user_id'], ['jeton_connexion', 'login_token'], ['jeton_hash', 'token_hash'],
        ['modifie_par', 'updated_by'], ['publie_par', 'published_by'], ['televerse_par', 'uploaded_by'],
        ['inutilise_depuis', 'unused_since'], ['cree_le', 'created_at'], ['utilisateur', 'users'],
        ['journal', 'audit_log'], ['parametre', 'setting'], ['accroche', 'hero']];
BEGIN
    FOR c IN
        SELECT conrelid::regclass::text AS tbl, conname AS old_name
        FROM pg_constraint
        WHERE contype IN ('p', 'u', 'f')
          AND conrelid IN ('users'::regclass, 'login_token'::regclass, 'audit_log'::regclass, 'setting'::regclass,
                           'media'::regclass, 'hero'::regclass)
    LOOP
        new_name := c.old_name;
        FOR i IN 1 .. array_length(pairs, 1) LOOP
            new_name := replace(new_name, pairs[i][1], pairs[i][2]);
        END LOOP;
        IF new_name <> c.old_name THEN
            EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I', c.tbl, c.old_name, new_name);
        END IF;
    END LOOP;

    FOR c IN
        SELECT i.relname AS old_name
        FROM pg_class i
        JOIN pg_index x ON x.indexrelid = i.oid
        WHERE i.relnamespace = 'public'::regnamespace
          AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.oid)
          AND x.indrelid IN ('users'::regclass, 'login_token'::regclass, 'audit_log'::regclass, 'setting'::regclass,
                             'media'::regclass, 'hero'::regclass)
    LOOP
        new_name := c.old_name;
        FOR i IN 1 .. array_length(pairs, 1) LOOP
            new_name := replace(new_name, pairs[i][1], pairs[i][2]);
        END LOOP;
        IF new_name <> c.old_name THEN
            EXECUTE format('ALTER INDEX %I RENAME TO %I', c.old_name, new_name);
        END IF;
    END LOOP;
END $$;
