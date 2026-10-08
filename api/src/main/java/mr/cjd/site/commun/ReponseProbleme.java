package mr.cjd.site.commun;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

/** Écrit un corps {@code application/problem+json} depuis un filtre de sécurité (hors contrôleurs). */
final class ReponseProbleme {

    private ReponseProbleme() {}

    static void ecrire(HttpServletResponse reponse, HttpStatus statut, String titre, String detail)
            throws IOException {
        reponse.setStatus(statut.value());
        reponse.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        reponse.setCharacterEncoding(StandardCharsets.UTF_8.name());
        reponse.getWriter()
                .write("{\"status\":%d,\"title\":\"%s\",\"detail\":\"%s\"}"
                        .formatted(statut.value(), echapper(titre), echapper(detail)));
    }

    private static String echapper(String texte) {
        return texte.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
