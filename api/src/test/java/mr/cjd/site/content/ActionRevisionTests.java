package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 006.2, US1 : consulter les versions d'une action et en restaurer une dans la version de travail. */
class ActionRevisionTests extends ActionIntegrationTest {

    /**
     * Création, publication, enregistrement, publication, enregistrement : cinq versions en base (l'arabe
     * du titre en dernier), quatre listées : l'enregistrement publié tel quel juste après ne fait pas doublon.
     */
    private UUID fiveRevisions(TestHttpClient editor, InputData input) {
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(publish(editor, id, currentVersion(editor, id)), HttpStatus.OK);
        expected(save(editor, id, input.title("V2", "ثان").version(currentVersion(editor, id))), HttpStatus.OK);
        return id;
    }

    private static UUID idOf(JsonNode item) {
        return UUID.fromString(item.get("id").asText());
    }

    private String workingTitle(TestHttpClient browser, UUID id) {
        return json(readAdmin(browser, id))
                .get("working")
                .get("title")
                .get("fr")
                .asText();
    }

    @Test
    void listsRevisionsNewestFirstWithRoles() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));

        var items = revisionItems(editor, id);

        assertThat(kinds(items)).containsExactly("SAVED", "PUBLISHED", "PUBLISHED", "CREATED");
        assertThat(items.stream().map(i -> i.get("role").asText()))
                .containsExactly("WORKING", "ONLINE", "PAST", "PAST");
        assertThat(items.stream().map(i -> i.get("restorable").asBoolean())).containsExactly(false, false, true, true);
        assertThat(items.stream().map(i -> i.get("firstPublication").asBoolean()))
                .containsExactly(false, false, true, false);
        assertThat(items.get(0).get("changes").get(0).get("field").asText()).isEqualTo("title");
        assertThat(items.get(0).get("changes").get(0).get("language").asText()).isEqualTo("ar");
        assertThat(items.get(1).get("changes")).isNotEmpty(); // publication : ce qui a changé sur le site
        assertThat(items.get(2).get("changes")).isEmpty(); // première publication
        assertThat(items.get(3).get("changes")).isEmpty(); // création
        assertThat(items.get(0).get("createdBy").asText()).isNotBlank();
        assertThat(items.get(0).get("createdAt").asText()).isNotBlank();
    }

    @Test
    void savePublishedAsIsIsHiddenButStaysStored() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));

        assertThat(jdbc.queryForObject("select count(*) from action_revision where action_id = ?", Integer.class, id))
                .isEqualTo(5); // FR-001 : rien n'est perdu
        var online = revisionItems(editor, id).get(1);
        assertThat(online.get("kind").asText()).isEqualTo("PUBLISHED");
        assertThat(online.get("changes")).isNotEmpty(); // la publication dit ce qui a changé
    }

    @Test
    void savePublishedBySomeoneElseStaysListed() {
        var author = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createAndPublish(author, input);
        expected(save(author, id, input.title("V2", "ثاني").version(currentVersion(author, id))), HttpStatus.OK);
        var publisher = openSession("ADMIN").browser();
        expected(publish(publisher, id, currentVersion(publisher, id)), HttpStatus.OK);

        assertThat(kinds(revisionItems(author, id))).containsExactly("PUBLISHED", "SAVED", "PUBLISHED", "CREATED");
    }

    @Test
    void onlyTheLastSaveBeforeAPublicationIsHidden() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(save(editor, id, input.title("V3", "ثالث").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(publish(editor, id, currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);

        assertThat(kinds(items)).containsExactly("PUBLISHED", "SAVED", "PUBLISHED", "CREATED");
        assertThat(items.get(1).get("restorable").asBoolean()).isTrue(); // V2 reste récupérable
    }

    @Test
    void saveBeforeTheFirstPublicationStaysListed() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createId(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(publish(editor, id, currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);

        // « Première publication » ne nomme aucun champ : seul l'enregistrement dit ce qui a changé.
        assertThat(kinds(items)).containsExactly("PUBLISHED", "SAVED", "CREATED");
        assertThat(items.get(1).get("changes")).isNotEmpty();
    }

    @Test
    void saveRevertingAnEarlierChangeStaysListed() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        input.title("V1", "عنوان V1").text("place", "Sélibaby", "سيلبابي");
        expected(save(editor, id, input.version(currentVersion(editor, id))), HttpStatus.OK);
        expected(publish(editor, id, currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);

        // La publication ne montre que le lieu ; l'enregistrement montre aussi le retour au premier titre.
        assertThat(kinds(items)).containsExactly("PUBLISHED", "SAVED", "SAVED", "PUBLISHED", "CREATED");
    }

    @Test
    void oldestVersionStaysListedEvenWhenPublishedAsIs() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        jdbc.update(
                "delete from action_revision where action_id = ? and id < (select id from action_revision"
                        + " where action_id = ? and kind = 'SAVED' order by id limit 1)",
                id,
                id); // reprise d'une action d'avant l'historique : la plus ancienne version est un enregistrement

        var items = revisionItems(editor, id);

        assertThat(kinds(items)).containsExactly("SAVED", "PUBLISHED", "SAVED");
        assertThat(items.get(2).get("initial").asBoolean()).isTrue();
    }

    @Test
    void neverPublishedActionHasWorkingVersionAndNoOnlineVersion() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));
        expected(save(editor, id, draftInput("Brouillon 2").version(currentVersion(editor, id))), HttpStatus.OK);

        var items = revisionItems(editor, id);

        assertThat(items.stream().map(i -> i.get("role").asText())).containsExactly("WORKING", "PAST");
    }

    @Test
    void restoreCopiesIntoWorkingVersionOnly() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        var firstPublication = revisionItems(editor, id).get(2);

        var response = restore(editor, id, idOf(firstPublication), currentVersion(editor, id));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unchanged").asBoolean()).isFalse();
        assertThat(json(response).get("warnings")).isEmpty();
        assertThat(workingTitle(editor, id)).isEqualTo("V1");
        assertThat(json(readAdmin(editor, id)).get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(publicTitles("fr", 2025)).containsExactly("V2"); // le site garde la version publiée
    }

    @Test
    void restoringAnOldVersionWithFourFiguresKeepsAllOfThem() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        var firstPublication = idOf(revisionItems(editor, id).get(2));
        var figure = "{\"value\":\"7\",\"label\":{\"fr\":\"admis\",\"ar\":null}}";
        jdbc.update(
                "update action_revision set content = jsonb_set(content, '{results}', cast(? as jsonb)) where id = ?",
                "[" + String.join(",", java.util.Collections.nCopies(4, figure)) + "]",
                firstPublication);

        var response = restore(editor, id, firstPublication, currentVersion(editor, id));

        expected(response, HttpStatus.OK);
        assertThat(json(readAdmin(editor, id)).get("working").get("results")).hasSize(4);
    }

    @Test
    void restoreCreatesRevisionAndActivity() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        var source = revisionItems(editor, id).get(2);

        expected(restore(editor, id, idOf(source), currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);
        assertThat(kinds(items)).startsWith("RESTORED", "SAVED", "PUBLISHED");
        assertThat(items.get(0).get("role").asText()).isEqualTo("WORKING");
        assertThat(items.get(0).get("restoredFromDate").asText())
                .isEqualTo(source.get("createdAt").asText());
        assertThat(items.get(1).get("role").asText()).isEqualTo("PAST");
        assertThat(auditLogActions()).contains("action.restored");
        assertThat(auditLogLabels("action.restored"))
                .singleElement()
                .asString()
                .contains("« V1 »")
                .contains("restaurée");
    }

    @Test
    void publishAfterRestoreAddsOnlineRevision() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        expected(
                restore(editor, id, idOf(revisionItems(editor, id).get(2)), currentVersion(editor, id)), HttpStatus.OK);

        expected(publish(editor, id, currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);
        assertThat(kinds(items)).startsWith("PUBLISHED", "RESTORED");
        assertThat(items.get(0).get("role").asText()).isEqualTo("ONLINE");
        assertThat(items.stream().filter(i -> i.get("role").asText().equals("WORKING")))
                .isEmpty();
        assertThat(publicTitles("fr", 2025)).containsExactly("V1");
    }

    @Test
    void workingAndOnlineAreNotRestorable() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        var items = revisionItems(editor, id);

        for (var item : items.subList(0, 2)) {
            var response = restore(editor, id, idOf(item), currentVersion(editor, id));
            assertThat(response.status()).isEqualTo(409);
            assertThat(json(response).get("code").asText()).isEqualTo("REVISION_NOT_RESTORABLE");
        }
        assertThat(kinds(revisionItems(editor, id))).hasSize(4);
    }

    @Test
    void savedBackToPublishedContentLeavesNoWorkingEntry() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(save(editor, id, input.title("V1", "عنوان V1").version(currentVersion(editor, id))), HttpStatus.OK);

        var items = revisionItems(editor, id);

        assertThat(json(readAdmin(editor, id)).get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(items.stream().map(i -> i.get("role").asText())).containsExactly("PAST", "PAST", "ONLINE", "PAST");
    }

    @Test
    void restoringTheWorkingContentChangesNothing() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("V1");
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("V2", "ثاني").version(currentVersion(editor, id))), HttpStatus.OK);
        expected(save(editor, id, input.title("V1", "عنوان V1").version(currentVersion(editor, id))), HttpStatus.OK);
        var sameAsWorking = idOf(revisionItems(editor, id).get(0));
        var version = currentVersion(editor, id);

        var response = restore(editor, id, sameAsWorking, version);

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unchanged").asBoolean()).isTrue();
        assertThat(currentVersion(editor, id)).isEqualTo(version);
        assertThat(revisionItems(editor, id)).hasSize(4);
        assertThat(auditLogActions()).doesNotContain("action.restored");
    }

    @Test
    void staleVersionIsRefusedWithAuthorAndTime() {
        var editor = openSession("EDITOR").browser();
        var id = fiveRevisions(editor, publishable("V1"));
        var past = idOf(revisionItems(editor, id).get(2));
        var stale = currentVersion(editor, id) - 1;

        var response = restore(editor, id, past, stale);

        assertThat(response.status()).isEqualTo(409);
        assertThat(json(response).get("updatedBy").asText()).isNotBlank();
        assertThat(json(response).get("updatedAt").asText()).isNotBlank();
        assertThat(kinds(revisionItems(editor, id))).hasSize(4);
    }

    @Test
    void missingPhotoIsRestoredWithoutPhotoAndWarns() {
        var admin = openSession("ADMIN").browser();
        var input = publishable("V1");
        var firstPhoto = actionPhoto(admin);
        input.photo(firstPhoto);
        expected(describe(admin, firstPhoto, "Une photo", "صورة"), HttpStatus.OK);
        var id = createAndPublish(admin, input);
        var secondPhoto = actionPhoto(admin);
        expected(describe(admin, secondPhoto, "Une autre", "أخرى"), HttpStatus.OK);
        expected(save(admin, id, input.photo(secondPhoto).version(currentVersion(admin, id))), HttpStatus.OK);
        expected(publish(admin, id, currentVersion(admin, id)), HttpStatus.OK);
        jdbc.update("delete from media where id = ?", firstPhoto); // plus utilisée : la médiathèque peut la supprimer
        var firstPublication = revisionItems(admin, id).stream()
                .filter(i -> i.get("firstPublication").asBoolean())
                .findFirst()
                .orElseThrow();

        var response = restore(admin, id, idOf(firstPublication), currentVersion(admin, id));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("warnings").get(0).get("code").asText()).isEqualTo("PHOTO_MISSING");
        assertThat(json(readAdmin(admin, id)).get("working").get("photoId").isNull())
                .isTrue();
    }

    @Test
    void historyIsPagedByTwentyWithACursor() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Titre 0"));
        for (int i = 1; i <= 44; i++) {
            expected(save(editor, id, draftInput("Titre " + i).version(currentVersion(editor, id))), HttpStatus.OK);
        }

        var first = json(revisions(editor, id));
        assertThat(first.get("items")).hasSize(20);
        assertThat(first.get("hasMore").asBoolean()).isTrue();
        var cursor1 = UUID.fromString(first.get("items").get(19).get("id").asText());
        var second = json(revisions(editor, id, cursor1));
        assertThat(second.get("items")).hasSize(20);
        assertThat(second.get("hasMore").asBoolean()).isTrue();
        var cursor2 = UUID.fromString(second.get("items").get(19).get("id").asText());
        var third = json(revisions(editor, id, cursor2));
        assertThat(third.get("items")).hasSize(5);
        assertThat(third.get("hasMore").asBoolean()).isFalse();
        assertThat(third.get("items").get(4).get("kind").asText()).isEqualTo("CREATED");
        assertThat(revisions(editor, id, UUID.randomUUID()).status()).isEqualTo(400);
    }

    @Test
    void authorNameIsKeptWhenTheAccountIsDisabled() {
        var author = openSession("EDITOR");
        var id = createId(author.browser(), draftInput("Brouillon"));
        jdbc.update("update users set status = 'DISABLED' where id = ?", author.id());
        var admin = openSession("ADMIN").browser();

        var items = revisionItems(admin, id);

        assertThat(items.get(0).get("createdBy").asText()).isNotBlank();
    }

    @Test
    void oldestRevisionNotCreatedByTheApiIsTheInitialVersion() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("V1"));
        jdbc.update(
                "delete from action_revision where action_id = ? and kind = 'CREATED'",
                id); // action d'avant l'historique

        var items = revisionItems(editor, id);

        assertThat(items).hasSize(1);
        assertThat(items.get(0).get("initial").asBoolean()).isTrue();
        assertThat(items.get(0).get("firstPublication").asBoolean()).isFalse();
        assertThat(items.get(0).get("changes")).isEmpty();
        assertThat(items.get(0).get("role").asText()).isEqualTo("ONLINE");
    }

    @Test
    void unpublishedActionKeepsItsHistoryAndShowsWorkingVersion() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("V1"));
        expected(unpublish(editor, id, currentVersion(editor, id)), HttpStatus.OK);

        var items = revisionItems(editor, id);

        assertThat(List.of("PUBLISHED", "CREATED")).isEqualTo(kinds(items));
        assertThat(items.stream().map(i -> i.get("role").asText())).containsExactly("WORKING", "PAST");
    }
}
