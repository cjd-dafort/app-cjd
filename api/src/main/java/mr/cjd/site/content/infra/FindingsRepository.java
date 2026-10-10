package mr.cjd.site.content.infra;

import mr.cjd.site.content.domain.Findings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FindingsRepository extends JpaRepository<Findings, Short> {

    /** Identifiant de l'unique constat (contrainte {@code CHECK (id = 1)}). */
    short ID = 1;

    default Findings readUnique() {
        return findById(ID).orElseThrow(() -> new IllegalStateException("Le constat (id = 1) manque : migration V005"));
    }
}
