-- SPEC 011.1 : détail, valeurs avant / après et texte de recherche du journal d'activité.
-- Ajout seul : la version précédente de l'API continue d'écrire dans audit_log sans connaître ces colonnes.

-- Repli pour la recherche : minuscules, sans accents ni voyelles arabes, apostrophe simple, « 8 500 » devient « 8500 ».
-- Équivalent Java : mr.cjd.site.dashboard.domain.SearchFold (AuditLogFoldTests compare les deux).
-- Ne pas modifier : search_text en dépend. Une évolution demande une nouvelle fonction et une nouvelle colonne.
CREATE FUNCTION audit_fold(value text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    RETURN regexp_replace(
        regexp_replace(
            replace(lower(normalize(coalesce(value, ''), NFD)), U&'\2019', ''''),
            '[\u0300-\u036f\u064b-\u065f\u0670]', '', 'g'),
        '(\d)[\s\u00a0\u202f]+(?=\d)', '\1', 'g');

-- Le libellé ne sert que sans détail (lignes antérieures) : un résultat a toujours une raison visible à l'écran.
CREATE FUNCTION audit_search_text(label text, detail text, changes jsonb) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    RETURN audit_fold(concat_ws(' ', coalesce(detail, label),
        (SELECT string_agg(concat_ws(' ', c ->> 'field', c ->> 'from', c ->> 'to'), ' ')
         FROM jsonb_array_elements(coalesce(changes, '[]'::jsonb)) AS c)));

ALTER TABLE audit_log
    ADD COLUMN detail text,
    ADD COLUMN changes jsonb,
    ADD COLUMN search_text text GENERATED ALWAYS AS (audit_search_text(label, detail, changes)) STORED;

COMMENT ON COLUMN audit_log.detail IS 'Objet concerné, sans l''action ; nul pour une ligne antérieure à la SPEC 011.1';
COMMENT ON COLUMN audit_log.changes IS 'Liste de {field, from, to, masked} ; nul sans modification';
COMMENT ON COLUMN audit_log.search_text IS 'Calculé : texte replié de la recherche, jamais écrit par l''API';
