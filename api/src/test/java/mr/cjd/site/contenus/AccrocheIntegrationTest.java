package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.ClientHttp;
import mr.cjd.site.medias.FabriqueImages;
import mr.cjd.site.medias.MediasIntegrationTest;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base des tests d'intégration de l'accroche : vrai PostgreSQL, volume de médias temporaire (hérités de la SPEC 003) et
 * des raccourcis pour saisir, enregistrer, publier et lire l'accroche. Les tests qui publient partent de
 * {@link #saisiePubliable()} : elle gagne une photo avec ses descriptions quand la photo devient obligatoire (US3).
 */
public abstract class AccrocheIntegrationTest extends MediasIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    /** Saisie de l'accroche, construite champ par champ ; {@link #json()} produit le corps de la requête. */
    protected static final class Saisie {
        private int version;
        private final Map<String, String[]> textes = new LinkedHashMap<>();
        private UUID photoId;

        public Saisie version(int version) {
            this.version = version;
            return this;
        }

        public Saisie texte(String champ, String fr, String ar) {
            textes.put(champ, new String[] {fr, ar});
            return this;
        }

        public Saisie titre(String fr, String ar) {
            return texte("titre", fr, ar);
        }

        public Saisie motValeur(String fr, String ar) {
            return texte("motValeur", fr, ar);
        }

        public Saisie intro(String fr, String ar) {
            return texte("intro", fr, ar);
        }

        public Saisie bouton1(String fr, String ar) {
            return texte("bouton1", fr, ar);
        }

        public Saisie bouton2(String fr, String ar) {
            return texte("bouton2", fr, ar);
        }

        public Saisie photo(UUID photoId) {
            this.photoId = photoId;
            return this;
        }

        public String json() {
            var corps = new LinkedHashMap<String, Object>();
            corps.put("version", version);
            for (var champ : new String[] {"titre", "motValeur", "intro", "bouton1", "bouton2"}) {
                var valeurs = textes.getOrDefault(champ, new String[] {null, null});
                var bilingue = new LinkedHashMap<String, Object>();
                bilingue.put("fr", valeurs[0]);
                bilingue.put("ar", valeurs[1]);
                corps.put(champ, bilingue);
            }
            corps.put("photoId", photoId == null ? null : photoId.toString());
            return JSON.writeValueAsString(corps);
        }
    }

    /** Saisie française complète, arabe renseigné, sans photo (la photo est ajoutée par {@code saisiePubliable}). */
    protected Saisie saisieFrancaise() {
        return new Saisie()
                .titre("Aidons chaque élève de Dafort à réussir ses examens.", "لنساعد كل تلميذ في دافورت على النجاح")
                .motValeur("réussir", "النجاح")
                .intro("Depuis mai 2025, des étudiants bénévoles donnent des cours de soutien.", "منذ مايو 2025")
                .bouton1("Faire un don", "تبرّع الآن")
                .bouton2("Devenir bénévole", "انضم متطوعًا");
    }

    /**
     * Saisie qui satisfait toutes les règles de publication : textes français complets et photo de l'accroche avec ses
     * descriptions française et arabe (FR-017). Chaque appel téléverse une photo neuve.
     */
    protected Saisie saisiePubliable() {
        var auteur = sessionOuverte("ADMIN").navigateur();
        var photo = photoAccroche(auteur);
        attendu(
                decrire(auteur, photo, "Les membres du club avec des élèves", "أعضاء النادي مع التلاميذ"),
                HttpStatus.OK);
        return saisieFrancaise().photo(photo);
    }

    protected ClientHttp.Reponse lireAdmin(ClientHttp navigateur) {
        return navigateur.get("/api/admin/accroche");
    }

    protected ClientHttp.Reponse enregistrer(ClientHttp navigateur, Saisie saisie) {
        return navigateur.put("/api/admin/accroche", saisie.json());
    }

    protected ClientHttp.Reponse publier(ClientHttp navigateur, int version) {
        return navigateur.post("/api/admin/accroche/publier", "{\"version\":" + version + "}");
    }

    protected ClientHttp.Reponse lirePublic(String langue) {
        return navigateur().get("/api/public/accroche?lang=" + langue);
    }

    protected ClientHttp.Reponse lirePublic(String langue, String jeton) {
        return navigateur().get("/api/public/accroche?lang=" + langue + "&apercu=" + jeton);
    }

    protected static JsonNode json(ClientHttp.Reponse reponse) {
        return JSON.readTree(reponse.corps());
    }

    protected static void attendu(ClientHttp.Reponse reponse, HttpStatus statut) {
        assertThat(reponse.statut()).as(reponse.corps()).isEqualTo(statut.value());
    }

    /** Numéro de version actuel de l'accroche, lu comme le ferait l'écran d'administration. */
    protected int versionActuelle(ClientHttp navigateur) {
        var reponse = lireAdmin(navigateur);
        attendu(reponse, HttpStatus.OK);
        return json(reponse).get("version").asInt();
    }

    /** Enregistre la saisie avec la version actuelle et renvoie la version suivante. */
    protected int enregistrerEtLireVersion(ClientHttp navigateur, Saisie saisie) {
        var reponse = enregistrer(navigateur, saisie.version(versionActuelle(navigateur)));
        attendu(reponse, HttpStatus.OK);
        return json(reponse).get("version").asInt();
    }

    /** Envoie une photo à l'emplacement {@code ACCROCHE} et renvoie son identifiant. */
    protected UUID photoAccroche(ClientHttp navigateur) {
        var reponse =
                envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), "ACCROCHE");
        attendu(reponse, HttpStatus.CREATED);
        return idDe(reponse);
    }

    /** Fixe les descriptions d'un média ({@code null} : non modifiée) et renvoie la réponse. */
    protected ClientHttp.Reponse decrire(ClientHttp navigateur, UUID mediaId, String altFr, String altAr) {
        var lecture = navigateur.get("/api/admin/medias/" + mediaId);
        attendu(lecture, HttpStatus.OK);
        var corps = new LinkedHashMap<String, Object>();
        corps.put("version", versionDe(lecture));
        if (altFr != null) {
            corps.put("altFr", altFr);
        }
        if (altAr != null) {
            corps.put("altAr", altAr);
        }
        return navigateur.patch("/api/admin/medias/" + mediaId, JSON.writeValueAsString(corps));
    }
}
