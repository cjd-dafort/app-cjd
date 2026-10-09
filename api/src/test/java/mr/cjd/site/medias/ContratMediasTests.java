package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import mr.cjd.site.medias.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le contrat `specs/003-gestion-medias/contracts/medias-api.yaml` décrit ce que l'API fait réellement : mêmes routes,
 * mêmes champs. Tant que springdoc n'est pas au socle, c'est ce test qui empêche le contrat de dériver (T070).
 */
class ContratMediasTests extends MediasIntegrationTest {

    private static final Path CONTRAT = Path.of("../specs/003-gestion-medias/contracts/medias-api.yaml");
    private static final JsonMapper JSON = JsonMapper.builder().build();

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
    private static Map<String, Object> schema(Map<String, Object> contrat, String nom) {
        var composants = (Map<String, Object>) contrat.get("components");
        return (Map<String, Object>) ((Map<String, Object>) composants.get("schemas")).get(nom);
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
    void lesRoutesDuContratSontCellesDeLApi() throws Exception {
        @SuppressWarnings("unchecked")
        var chemins = (Map<String, Object>) contrat().get("paths");
        var attendues = new TreeSet<String>();
        chemins.forEach((chemin, operations) -> ((Map<String, Object>) operations)
                .keySet().stream()
                        .filter(k ->
                                Set.of("get", "post", "patch", "delete", "put").contains(k))
                        .forEach(methode -> attendues.add(methode.toUpperCase() + " " + chemin)));

        var reelles = new TreeSet<String>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            for (var motif : info.getPathPatternsCondition().getPatternValues()) {
                if (motif.startsWith("/api/admin/medias")) {
                    for (RequestMethod methode : info.getMethodsCondition().getMethods()) {
                        reelles.add(methode.name() + " " + motif);
                    }
                }
            }
        });

        assertThat(reelles).as("routes /api/admin/medias de l'API").isEqualTo(attendues);
    }

    @Test
    @SuppressWarnings("unchecked")
    void lesChampsDUnMediaSontCeuxDuContrat() throws Exception {
        var contrat = contrat();
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var reponse = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), "ACTION");
        var media = JSON.readTree(reponse.corps());
        var schemaMedia = schema(contrat, "Media");

        assertThat(cles(media)).as("champs d'un média").isEqualTo(proprietes(schemaMedia));
        assertThat(cles(media)).containsAll(obligatoires(schemaMedia));
        assertThat(cles(media.get("variantes").get(0)))
                .as("champs d'une version")
                .isEqualTo(proprietes(schema(contrat, "Variante")));

        // Après un recadrage, la zone suit le schéma de recadrage.
        var recadre = navigateur.patch(
                "/api/admin/medias/" + idDe(reponse),
                "{\"version\":%d,\"recadrage\":{\"x\":0,\"y\":0,\"l\":900,\"h\":600}}".formatted(versionDe(reponse)));
        assertThat(cles(JSON.readTree(recadre.corps()).get("recadrage")))
                .as("champs d'un recadrage")
                .isEqualTo(proprietes(schema(contrat, "Recadrage")));
    }

    @Test
    void lesValeursEnumereesDuContratSontCellesDuCode() throws Exception {
        @SuppressWarnings("unchecked")
        var emplacements = (List<String>) schema(contrat(), "Emplacement").get("enum");

        assertThat(emplacements)
                .containsExactlyInAnyOrder(java.util.Arrays.stream(mr.cjd.site.medias.domaine.Emplacement.values())
                        .map(Enum::name)
                        .toArray(String[]::new));
    }

    @Test
    @SuppressWarnings("unchecked")
    void leCorpsDuConflitDeSuppressionSuitLeContrat() throws Exception {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(900, 600)), "ACTION"));
        usages.declarer(id, new UsageMedia("ACTION", "42", "Distribution de fournitures"));

        var reponse = navigateur.appeler("DELETE", "/api/admin/medias/" + id, "");

        // `ProblemeMediaUtilise` est un `allOf` : la forme d'un usage est dans le second élément.
        var allOf = (List<Map<String, Object>>)
                schema(contrat(), "ProblemeMediaUtilise").get("allOf");
        var champUsages =
                (Map<String, Object>) ((Map<String, Object>) allOf.get(1).get("properties")).get("usages");
        var forme = new TreeSet<>(
                ((Map<String, Object>) ((Map<String, Object>) champUsages.get("items")).get("properties")).keySet());
        var corps = JSON.readTree(reponse.corps());
        assertThat(corps.get("status").intValue()).isEqualTo(409);
        assertThat(cles(corps.get("usages").get(0))).isEqualTo(forme);
    }

    @Test
    void lePatchAccepteExactementLesChampsDuContrat() throws Exception {
        @SuppressWarnings("unchecked")
        var attendus = proprietes(schema(contrat(), "ModificationMedia"));
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(900, 600)), "ACTION");

        // Chaque champ du contrat est réellement pris en compte.
        var corps =
                "{\"version\":%d,\"altFr\":\"Français\",\"altAr\":\"عربي\",\"recadrage\":{\"x\":0,\"y\":0,\"l\":600,\"h\":400}}"
                        .formatted(versionDe(cree));
        assertThat(cles(JSON.readTree(corps))).isEqualTo(attendus);
        var reponse = navigateur.patch("/api/admin/medias/" + idDe(cree), corps);

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps()).contains("\"altFr\":\"Français\"").contains("\"altAr\":\"عربي\"");
        assertThat(JSON.readTree(reponse.corps()).get("recadrage").get("l").intValue())
                .isEqualTo(600);
    }
}
