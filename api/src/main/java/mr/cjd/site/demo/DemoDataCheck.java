package mr.cjd.site.demo;

import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * SPEC 025, FR-009 : après les lots de démonstration, vérifie les règles que seul le code applique (les contraintes SQL
 * s'appliquent d'office). Tourne dans la transaction du chargement, sur toute la base : au premier chargement, un écart
 * vient des lots et annule tout (FR-010) ; ensuite, il peut venir d'une saisie du backoffice et n'est que signalé.
 */
final class DemoDataCheck {

    /** Chaque requête renvoie le libellé des contenus fautifs. */
    private static final List<String[]> RULES = List.of(
            new String[] {"photo publiée sans description française", """
                SELECT 'média ' || m.original_name || ' (' || m.slot || ')' FROM media m
                WHERE (m.alt_fr IS NULL OR btrim(m.alt_fr) = '')
                  AND (m.id IN (SELECT photo_id FROM action WHERE status <> 'DRAFT')
                    OR m.id IN (SELECT photo_id FROM hero WHERE status <> 'DRAFT')
                    OR m.id IN (SELECT cover_id FROM news WHERE status IN ('PUBLISHED', 'PUBLISHED_MODIFIED'))
                    OR m.id IN (SELECT portrait_id FROM board_member)
                    OR m.id IN (SELECT logo_id FROM partner WHERE visible))
                """},
            new String[] {"action publiée sans texte complet en français et en arabe", """
                SELECT 'action « ' || coalesce(title_fr, id::text) || ' »' FROM action
                WHERE status <> 'DRAFT' AND (title_fr IS NULL OR title_ar IS NULL OR description_fr IS NULL
                    OR description_ar IS NULL OR place_fr IS NULL OR place_ar IS NULL)
                """},
            new String[] {"accroche publiée incomplète", """
                SELECT 'accroche' FROM hero WHERE status <> 'DRAFT' AND (title_fr IS NULL OR title_ar IS NULL
                    OR intro_fr IS NULL OR intro_ar IS NULL OR photo_id IS NULL)
                """},
            new String[] {"constat publié incomplet", """
                SELECT 'constat' FROM findings WHERE status <> 'DRAFT' AND (title_fr IS NULL OR title_ar IS NULL)
                """},
            new String[] {
                "membre du bureau sans portrait",
                "SELECT 'membre du bureau ' || name FROM board_member WHERE status = 'ACTIVE' AND portrait_id IS NULL"
            });

    /** Contenus fautifs, lus dans la transaction en cours ; liste vide si tout est conforme. */
    static List<String> faults(DataSource dataSource) {
        var jdbc = new JdbcTemplate(dataSource);
        var faults = new ArrayList<String>();
        for (var rule : RULES) {
            jdbc.queryForList(rule[1], String.class).forEach(content -> faults.add(rule[0] + " : " + content));
        }
        return faults;
    }

    private DemoDataCheck() {}
}
