package mr.cjd.site.content.infra;

import mr.cjd.site.content.domain.Hero;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HeroRepository extends JpaRepository<Hero, Short> {

    /** Identifiant de l'unique accroche (contrainte {@code CHECK (id = 1)}). */
    short ID = 1;

    default Hero readUnique() {
        return findById(ID).orElseThrow(() -> new IllegalStateException("L'hero (id = 1) manque : migration V004"));
    }
}
