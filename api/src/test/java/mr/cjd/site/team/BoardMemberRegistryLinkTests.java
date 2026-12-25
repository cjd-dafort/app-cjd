package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 007.1 : lien facultatif d'un membre du bureau vers sa fiche du registre (FR-001, FR-006, FR-007). */
class BoardMemberRegistryLinkTests extends TeamIntegrationTest {

    private static final String BOARD = "/api/admin/board-members/";
    private static final String REGISTRY = "/api/admin/members";
    private static final String REGISTRY_NAME = "Fiche d'essai";
    private static final AtomicInteger PHONES = new AtomicInteger(27000000);

    private static UUID registryMember(TestHttpClient admin) {
        var response = admin.post(
                REGISTRY,
                body(Map.of(
                        "name",
                        REGISTRY_NAME,
                        "phone",
                        String.valueOf(PHONES.incrementAndGet()),
                        "joinedOn",
                        "2025-01-01",
                        "category",
                        "ACTIVE_MEMBER")));
        expected(response, HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asText());
    }

    private TestHttpClient.Reply link(TestHttpClient browser, UUID boardMember, UUID registryMember) {
        var fields = member("A", "R", null);
        fields.put("version", version(browser, BOARD + boardMember));
        fields.put("registryLink", Collections.singletonMap("memberId", registryMember));
        return browser.put(BOARD + boardMember, body(fields));
    }

    private static JsonNode linkOf(TestHttpClient browser, UUID boardMember) {
        return json(browser.get(BOARD + boardMember)).get("registryLink");
    }

    @Test
    @DisplayName("FR-001 : l'administrateur lie la fiche à l'ajout ou à la modification, puis retire le lien")
    void adminLinksAndUnlinks() {
        var admin = openSession("ADMIN").browser();
        var sheet = registryMember(admin);
        var fields = member("A", "R", null);
        fields.put("registryLink", Map.of("memberId", sheet));

        var created = admin.post("/api/admin/board-members", body(fields));

        expected(created, HttpStatus.CREATED);
        var id = UUID.fromString(json(created).get("id").asText());
        var link = linkOf(admin, id);
        assertThat(link.get("linked").asBoolean()).isTrue();
        assertThat(link.get("member").get("id").asText()).isEqualTo(sheet.toString());
        assertThat(link.get("member").get("name").asText()).isEqualTo(REGISTRY_NAME);
        assertThat(link.get("member").get("memberNumber").isNull()).isTrue();

        expected(link(admin, id, null), HttpStatus.OK);
        assertThat(linkOf(admin, id).get("linked").asBoolean()).isFalse();
        assertThat(linkOf(admin, id).get("member").isNull()).isTrue();

        expected(link(admin, id, sheet), HttpStatus.OK);
        assertThat(linkOf(admin, id).get("linked").asBoolean()).isTrue();
        assertThat(auditLogLabels("board-member.registry-link"))
                .containsExactly(
                        "Membre « A » : relié à une fiche du registre",
                        "Membre « A » : lien au registre retiré",
                        "Membre « A » : relié à une fiche du registre");

        // SPEC 011.1 : le journal montre que le lien change, jamais vers quelle fiche.
        expected(link(admin, id, registryMember(admin)), HttpStatus.OK);
        assertThat(journal("board-member.registry-link"))
                .containsExactly(
                        "A | relié au registre : non → oui",
                        "A | relié au registre : oui → non",
                        "A | relié au registre : non → oui",
                        "A | fiche du registre modifié");
    }

    @Test
    @DisplayName("FR-006 : l'éditeur sait qu'un lien existe, sans nom ; il ne peut pas le changer")
    void editorNeitherSeesNorChangesTheSheet() {
        var admin = openSession("ADMIN").browser();
        var editor = openSession("EDITOR").browser();
        var sheet = registryMember(admin);
        jdbc.update("update member set member_number = 9042 where id = ?", sheet);
        var id = addMember(admin, "A", "R", null);
        expected(link(admin, id, sheet), HttpStatus.OK);
        assertThat(linkOf(admin, id).get("member").get("memberNumber").asText()).isEqualTo("CJD-9042");

        for (var path : new String[] {BOARD + id, "/api/admin/board-members"}) {
            assertThat(editor.get(path).body())
                    .contains("\"linked\":true")
                    .doesNotContain(REGISTRY_NAME)
                    .doesNotContain("9042")
                    .doesNotContain(sheet.toString());
        }
        expected(link(editor, id, null), HttpStatus.FORBIDDEN);
        var created = member("B", "R", null);
        created.put("registryLink", Map.of("memberId", sheet));
        expected(editor.post("/api/admin/board-members", body(created)), HttpStatus.FORBIDDEN);

        var plain = member("A2", "R", null);
        plain.put("version", version(editor, BOARD + id));
        expected(editor.put(BOARD + id, body(plain)), HttpStatus.OK);
        assertThat(linkOf(admin, id).get("member").get("name").asText()).isEqualTo(REGISTRY_NAME);
    }

    @Test
    @DisplayName("SC-004 : le site public ne reçoit rien de la fiche liée")
    void publicSiteNeverSeesTheLink() {
        var admin = openSession("ADMIN").browser();
        var sheet = registryMember(admin);
        expected(link(admin, addMember(admin, "A", "R", null), sheet), HttpStatus.OK);

        assertThat(browser().get("/api/public/team?lang=fr").body())
                .contains("\"A\"")
                .doesNotContain("registry")
                .doesNotContain(REGISTRY_NAME)
                .doesNotContain(sheet.toString());
    }

    @Test
    @DisplayName("Fiche inconnue ou anonymisée : erreur sur le champ, rien n'est enregistré")
    void unknownOrAnonymizedSheetIsRefused() {
        var admin = openSession("ADMIN").browser();
        var id = addMember(admin, "Avant", "R", null);
        var anonymized = registryMember(admin);
        expected(admin.post(REGISTRY + "/" + anonymized + "/anonymize", "{}"), HttpStatus.OK);

        for (var sheet : new UUID[] {UUID.randomUUID(), anonymized}) {
            var response = link(admin, id, sheet);
            expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(json(response).get("errors").get(0).get("field").asText())
                    .isEqualTo("registryLink");
        }
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("Avant");
    }

    @Test
    @DisplayName("FR-007 : anonymiser la fiche retire le lien et refuse un enregistrement concurrent")
    void anonymizingTheSheetRemovesTheLink() {
        var admin = openSession("ADMIN").browser();
        var sheet = registryMember(admin);
        var id = addMember(admin, "A", "R", null);
        expected(link(admin, id, sheet), HttpStatus.OK);
        var stale = member("A2", "R", null);
        stale.put("version", version(admin, BOARD + id));

        expected(admin.post(REGISTRY + "/" + sheet + "/anonymize", "{}"), HttpStatus.OK);

        assertThat(linkOf(admin, id).get("linked").asBoolean()).isFalse();
        expected(admin.put(BOARD + id, body(stale)), HttpStatus.CONFLICT);
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A");
    }

    @Test
    @DisplayName("FR-007 : supprimer la fiche retire le lien, le membre du bureau reste")
    void deletingTheSheetRemovesTheLink() {
        var admin = openSession("ADMIN").browser();
        var sheet = registryMember(admin);
        var id = addMember(admin, "A", "R", null);
        expected(link(admin, id, sheet), HttpStatus.OK);

        expected(admin.call("DELETE", REGISTRY + "/" + sheet, ""), HttpStatus.NO_CONTENT);

        assertThat(linkOf(admin, id).get("linked").asBoolean()).isFalse();
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A");
    }
}
