package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import mr.cjd.site.commun.StatutPublication;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;

/**
 * Le contrat `specs/004-page-accueil/contracts/accroche-api.yaml` décrit ce que l'API fait réellement : mêmes routes,
 * mêmes champs. Tant que springdoc n'est pas au socle, c'est ce test qui empêche le contrat de dériver (T071).
 */
class ContratAccrocheTests extends AccrocheIntegrationTest {

    private static final Path CONTRAT = Path.of("../specs/004-page-accueil/contracts/accroche-api.yaml");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    @SuppressWarnings("unchecked")
    private static Map<String, Object> contrat() throws Exception {
        assertThat(CONTRAT)
                .as("le contrat est lu depuis le dépôt (dossier de travail : api/)")
                .exists();
        return new Yaml().load(Files.readString(CONTRAT));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> schema(String nom) throws Exception {
        var composants = (Map<String, Object>) contrat().get("components");
        return (Map<String, Object>) ((Map<String, Object>) composants.get("schemas")).get(nom);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> sousSchema(Map<String, Object> schema, String propriete) {
        return (Map<String, Object>) ((Map<String, Object>) schema.get("properties")).get(propriete);
    }

    @SuppressWarnings("unchecked")
    private static Set<String> proprietes(Map<String, Object> schema) {
        return new TreeSet<>(((Map<String, Object>) schema.get("properties")).keySet());
    }

    @SuppressWarnings("unchecked")
    private static Set<String> obligatoires(Map<String, Object> schema) {
        return new TreeSet<>((List<String>) schema.getOrDefault("required", List.of()));
    }

    private static Set<String> cles(JsonNode noeud) {
        var cles = new TreeSet<String>();
        noeud.propertyNames().forEach(cles::add);
        return cles;
    }

    @Test
    @SuppressWarnings("unchecked")
    void lesRoutesDuContratSontCellesDeLApi() throws Exception {
        var attendues = new TreeSet<String>();
        ((Map<String, Object>) contrat().get("paths"))
                .forEach((chemin, operations) -> ((Map<String, Object>) operations)
                        .keySet().stream()
                                .filter(k -> Set.of("get", "post", "patch", "delete", "put")
                                        .contains(k))
                                .forEach(methode -> attendues.add(methode.toUpperCase() + " " + chemin)));

        var reelles = new TreeSet<String>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            for (var motif : info.getPathPatternsCondition().getPatternValues()) {
                if (motif.startsWith("/api/admin/accroche") || motif.startsWith("/api/public/accroche")) {
                    for (RequestMethod methode : info.getMethodsCondition().getMethods()) {
                        reelles.add(methode.name() + " " + motif);
                    }
                }
            }
        });

        assertThat(reelles).as("routes de l'accroche").isEqualTo(attendues);
        assertThat(attendues)
                .containsExactlyInAnyOrder(
                        "GET /api/public/accroche",
                        "GET /api/admin/accroche",
                        "PUT /api/admin/accroche",
                        "POST /api/admin/accroche/publier",
                        "GET /api/admin/accroche/apercu");
    }

    @Test
    void lAffichagePublicSuitLeContratAvecEtSansPhoto() throws Exception {
        var schema = schema("AffichageAccroche");
        var admin = sessionOuverte("ADMIN").navigateur();

        var vide = json(lirePublic("fr"));
        assertThat(cles(vide)).as("champs de l'affichage public").isEqualTo(proprietes(schema));
        assertThat(cles(vide)).containsAll(obligatoires(schema));

        attendu(publier(admin, enregistrerEtLireVersion(admin, saisiePubliable())), HttpStatus.OK);
        var publie = json(lirePublic("fr"));
        assertThat(cles(publie)).isEqualTo(proprietes(schema));
        assertThat(cles(publie.get("photo")))
                .as("champs d'une image publique")
                .isEqualTo(proprietes(schema("ImagePublique")));
    }

    @Test
    void laLectureAdminSuitLeContrat() throws Exception {
        var schema = schema("AccrocheAdmin");
        var admin = sessionOuverte("ADMIN").navigateur();
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisiePubliable())), HttpStatus.OK);

        var corps = json(lireAdmin(admin));

        assertThat(cles(corps)).as("champs de l'accroche d'administration").isEqualTo(proprietes(schema));
        assertThat(cles(corps)).containsAll(obligatoires(schema));
        assertThat(cles(corps.get("travail")))
                .as("champs de la version de travail")
                .isEqualTo(proprietes(sousSchema(schema, "travail")));
        assertThat(cles(corps.get("completudeAr")))
                .as("champs de la complétude arabe")
                .isEqualTo(proprietes(sousSchema(schema, "completudeAr")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void lesValeursDeStatutDuContratSontCellesDuCode() throws Exception {
        var statut =
                (List<String>) sousSchema(schema("AccrocheAdmin"), "statut").get("enum");

        assertThat(statut)
                .containsExactlyInAnyOrder(java.util.Arrays.stream(StatutPublication.values())
                        .map(Enum::name)
                        .toArray(String[]::new));
    }

    @Test
    void laSaisieEnvoyeeParLEcranSuitLeContrat() throws Exception {
        var schema = schema("SaisieAccroche");

        var corps = JSON.readTree(saisieFrancaise().version(0).json());

        assertThat(cles(corps)).as("champs de la saisie").isEqualTo(proprietes(schema));
        assertThat(cles(corps)).containsAll(obligatoires(schema));
        assertThat(cles(corps.get("titre")))
                .as("champs d'un texte bilingue")
                .isEqualTo(proprietes(schema("TexteBilingue")));
    }

    @Test
    void laPublicationSuitLeContratAvecUnAvertissement() throws Exception {
        var schema = schema("ResultatPublication");
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable().bouton1("Faire un don", null));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK);
        var corps = json(reponse);
        assertThat(cles(corps)).as("champs du résultat de publication").isEqualTo(proprietes(schema));
        assertThat(corps.get("avertissements")).isNotEmpty();
        @SuppressWarnings("unchecked")
        var forme = proprietes((Map<String, Object>)
                ((Map<String, Object>) sousSchema(schema, "avertissements").get("items")));
        assertThat(cles(corps.get("avertissements").get(0)))
                .as("champs d'un avertissement")
                .isEqualTo(forme);
        assertThat(cles(corps.get("accroche")))
                .as("l'accroche renvoyée par la publication")
                .isEqualTo(proprietes(schema("AccrocheAdmin")));
    }

    @Test
    void leLienDApercuSuitLeContrat() throws Exception {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = admin.get("/api/admin/accroche/apercu?lang=fr");

        attendu(reponse, HttpStatus.OK);
        assertThat(cles(json(reponse))).as("champs du lien d'aperçu").isEqualTo(proprietes(schema("LienApercu")));
    }

    @Test
    void lesRefusSuiventLeSchemaDeProbleme() throws Exception {
        var schema = schema("Probleme");
        var admin = sessionOuverte("ADMIN").navigateur();

        var refus = enregistrer(admin, saisieFrancaise().version(0).bouton1("b".repeat(25), "ب"));

        attendu(refus, HttpStatus.UNPROCESSABLE_CONTENT);
        var corps = json(refus);
        assertThat(cles(corps)).containsAll(obligatoires(schema));
        assertThat(corps.get("erreurs").get(0).propertyNames()).containsExactlyInAnyOrder("champ", "message");
    }
}
