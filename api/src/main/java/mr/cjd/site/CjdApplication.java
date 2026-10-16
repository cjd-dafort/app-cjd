package mr.cjd.site;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * API du site et du backoffice du C.J.D.
 *
 * <p>Monolithe modulaire (ADR-0001) : chaque sous-package direct est un module Spring Modulith
 * (auth, parametres, medias, contenus, equipe, messages, tableaudebord, publique, commun).
 */
@SpringBootApplication
public class CjdApplication {

    public static void main(String[] args) {
        SpringApplication.run(CjdApplication.class, args);
    }
}
