package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.ClientHttp;
import org.springframework.http.HttpStatus;

/** Base des tests de paramètres : un administrateur connecté et des raccourcis d'appel. */
abstract class ParametresIntegrationTest extends AuthIntegrationTest {

    protected ClientHttp admin() {
        return sessionOuverte("ADMIN").navigateur();
    }

    /** Corps JSON {@code {"valeurs":{...}}} ; une valeur {@code null} vide le paramètre. */
    protected static String lot(Map<String, String> valeurs) {
        var sb = new StringBuilder("{\"valeurs\":{");
        var premier = true;
        for (var e : valeurs.entrySet()) {
            if (!premier) {
                sb.append(',');
            }
            premier = false;
            sb.append('"').append(e.getKey()).append("\":");
            sb.append(e.getValue() == null ? "null" : "\"" + e.getValue().replace("\"", "\\\"") + "\"");
        }
        return sb.append("}}").toString();
    }

    protected static String lot(String cle, String valeur) {
        return lot(new java.util.LinkedHashMap<>(java.util.Collections.singletonMap(cle, valeur)));
    }

    protected ClientHttp.Reponse enregistrer(ClientHttp navigateur, String cle, String valeur) {
        return navigateur.put("/api/admin/parametres", lot(cle, valeur));
    }

    protected ClientHttp.Reponse publics(String langue) {
        return navigateur().get("/api/public/parametres?lang=" + langue);
    }

    protected String valeurEnBase(String cle) {
        return jdbc.queryForObject("select valeur from parametre where cle = ?", String.class, cle);
    }

    protected static void assertStatut(ClientHttp.Reponse reponse, HttpStatus attendu) {
        assertThat(reponse.statut()).as(reponse.corps()).isEqualTo(attendu.value());
    }
}
