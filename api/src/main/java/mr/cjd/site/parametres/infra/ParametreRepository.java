package mr.cjd.site.parametres.infra;

import java.util.List;
import mr.cjd.site.parametres.domaine.Parametre;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ParametreRepository extends JpaRepository<Parametre, String> {

    List<Parametre> findAllByOrderByCleAsc();
}
