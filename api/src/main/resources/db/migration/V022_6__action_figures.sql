-- SPEC 006.3 : chiffres libres sur la carte d'une action (« 11 / 34 », « 57 ») à la place de « admis / total », et
-- publication sans version arabe (l'action est alors masquée sur le site arabe).
-- Compatible N-1 (R-02) : `admitted` et `total` restent lisibles et modifiables par l'ancienne API. Le déclencheur garde
-- les deux écritures cohérentes ; il sera retiré avec les deux colonnes dans une version suivante.

ALTER TABLE action_result
    ADD COLUMN value text NULL
        CONSTRAINT action_result_value CHECK (btrim(value) <> '' AND char_length(value) <= 15),
    ALTER COLUMN admitted DROP NOT NULL,
    ALTER COLUMN total DROP NOT NULL;

-- Même texte que celui affiché jusqu'ici par le site : « 23 » quand tous sont admis, sinon « 11 / 34 ».
UPDATE action_result
SET value = CASE WHEN admitted = total THEN total::text ELSE admitted || ' / ' || total END;

ALTER TABLE action_result ALTER COLUMN value SET NOT NULL;

CREATE FUNCTION action_result_value_sync() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.value IS DISTINCT FROM OLD.value THEN
        -- Écrit par la nouvelle API : les anciennes colonnes ne décrivent plus ce chiffre.
        NEW.admitted := NULL;
        NEW.total := NULL;
    ELSIF NEW.admitted IS NOT NULL AND NEW.total IS NOT NULL
        AND (NEW.value IS NULL
             OR (TG_OP = 'UPDATE' AND (NEW.admitted, NEW.total) IS DISTINCT FROM (OLD.admitted, OLD.total))) THEN
        -- Écrit par l'ancienne API.
        NEW.value := CASE WHEN NEW.admitted = NEW.total THEN NEW.total::text
                          ELSE NEW.admitted || ' / ' || NEW.total END;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER action_result_value_sync
    BEFORE INSERT OR UPDATE ON action_result
    FOR EACH ROW EXECUTE FUNCTION action_result_value_sync();

-- Le titre arabe n'est plus exigé en ligne. La description française ne l'est que par l'API : des actions déjà en ligne
-- peuvent ne pas en avoir.
ALTER TABLE action
    DROP CONSTRAINT action_published_complete,
    ADD CONSTRAINT action_published_complete CHECK (
        status = 'DRAFT'
        OR (title_fr IS NOT NULL AND action_date IS NOT NULL
            AND school_year IS NOT NULL AND photo_id IS NOT NULL));
