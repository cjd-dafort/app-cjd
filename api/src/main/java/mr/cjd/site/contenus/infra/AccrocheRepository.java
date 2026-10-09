package mr.cjd.site.contenus.infra;

import mr.cjd.site.contenus.domaine.Accroche;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccrocheRepository extends JpaRepository<Accroche, Short> {

    /** Identifiant de l'unique accroche (contrainte {@code CHECK (id = 1)}). */
    short ID = 1;

    default Accroche lireUnique() {
        return findById(ID).orElseThrow(() -> new IllegalStateException("L'accroche (id = 1) manque : migration V004"));
    }
}
