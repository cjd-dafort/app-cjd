-- SPEC 002 : paramètres du site. Une ligne par clé du catalogue (data-model.md) ; toutes les valeurs sont vides.
-- Aucun numéro, aucune adresse ni aucun nom réel ne figure ici (constitution, principe V).
CREATE TABLE parametre (
    cle         text PRIMARY KEY,
    groupe      text        NOT NULL CHECK (groupe IN ('DONS', 'CONTACT', 'ASSOCIATION', 'RESEAUX')),
    type        text        NOT NULL CHECK (type IN ('TELEPHONE', 'EMAIL', 'URL', 'TEXTE', 'DATE', 'IMAGE')),
    obligatoire boolean     NOT NULL,
    sensible    boolean     NOT NULL DEFAULT false,
    repere      text        NOT NULL,
    valeur      text        NULL CHECK (valeur IS NULL OR btrim(valeur) <> ''),
    modifie_par uuid        NULL REFERENCES utilisateur (id),
    modifie_le  timestamptz NULL
);

INSERT INTO parametre (cle, groupe, type, obligatoire, sensible, repere) VALUES
    ('don_bankily',                 'DONS',        'TELEPHONE', true,  false, '[NUMÉRO BANKILY]'),
    ('don_masrvi',                  'DONS',        'TELEPHONE', true,  false, '[NUMÉRO MASRVI]'),
    ('don_beneficiaire',            'DONS',        'TEXTE',     true,  false, '[NOM DU BÉNÉFICIAIRE]'),
    ('tel_principal',               'CONTACT',     'TELEPHONE', true,  false, '[TÉLÉPHONE PRINCIPAL]'),
    ('tel_secondaire',              'CONTACT',     'TELEPHONE', false, false, ''),
    ('email_public',                'CONTACT',     'EMAIL',     true,  true,  '[E-MAIL PUBLIC]'),
    ('siege_fr',                    'CONTACT',     'TEXTE',     true,  false, '[SIÈGE]'),
    ('siege_ar',                    'CONTACT',     'TEXTE',     true,  false, '[SIÈGE]'),
    ('nom_fr',                      'ASSOCIATION', 'TEXTE',     true,  false, '[NOM DE L''ASSOCIATION]'),
    ('nom_ar',                      'ASSOCIATION', 'TEXTE',     true,  false, '[NOM DE L''ASSOCIATION]'),
    ('recepisse',                   'ASSOCIATION', 'TEXTE',     true,  false, '[N° DE RÉCÉPISSÉ]'),
    ('date_creation',               'ASSOCIATION', 'DATE',      true,  false, '[DATE DE CRÉATION]'),
    ('logo',                        'ASSOCIATION', 'IMAGE',     true,  true,  '[LOGO]'),
    ('facebook',                    'RESEAUX',     'URL',       true,  false, '[LIEN FACEBOOK]'),
    ('linkedin',                    'RESEAUX',     'URL',       true,  false, '[LIEN LINKEDIN]'),
    ('youtube',                     'RESEAUX',     'URL',       false, false, ''),
    ('email_destinataire_messages', 'RESEAUX',     'EMAIL',     true,  true,  '[E-MAIL DES MESSAGES]');
