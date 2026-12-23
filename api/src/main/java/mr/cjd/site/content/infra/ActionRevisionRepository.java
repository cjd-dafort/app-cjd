package mr.cjd.site.content.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.content.domain.ActionRevision;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActionRevisionRepository extends JpaRepository<ActionRevision, UUID> {

    /**
     * Toutes les versions d'une action, de la plus récente à la plus ancienne (l'identifiant UUID v7 suit l'ordre de
     * création). Quelques dizaines par action : l'API lit le tout, calcule rôles et résumés, puis découpe la page.
     */
    List<ActionRevision> findByActionIdOrderByIdDesc(UUID actionId);
}
