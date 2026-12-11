package mr.cjd.site.content.api;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Lecture minimale des actions par les autres modules (SPEC 015 : rattacher une opération ou une subvention à une
 * action). Toutes les actions, publiées ou non ; le titre est le titre français enregistré.
 */
public interface ActionDirectory {

    /** {@code title} vaut « Action sans titre » si le titre français est vide ; {@code schoolYear} peut être nul. */
    record ActionEntry(UUID id, String title, Integer schoolYear) {}

    /** Les actions, de la plus récente à la plus ancienne. */
    List<ActionEntry> all();

    Optional<ActionEntry> find(UUID id);
}
