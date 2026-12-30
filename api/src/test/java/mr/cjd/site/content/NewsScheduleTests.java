package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import mr.cjd.site.content.domain.NewsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US2, FR-003, SC-003 : programmer une publication ; elle se fait seule, à la minute près. */
class NewsScheduleTests extends NewsIntegrationTest {

    @Autowired
    NewsService service;

    @Test
    void scheduledNewsIsPublishedWhenItsMinuteComes() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));
        var at = Instant.now().plus(2, ChronoUnit.MINUTES).truncatedTo(ChronoUnit.MINUTES);

        expected(schedule(editor, id, at.toString()), HttpStatus.OK);
        assertThat(status(editor, id)).isEqualTo("SCHEDULED");
        assertThat(json(readAdmin(editor, id)).get("scheduledFor").asText()).isEqualTo(at.toString());

        // Avant l'heure : rien ne change, le site ne la montre pas.
        assertThat(service.publishDue(at.minusSeconds(1))).isZero();
        assertThat(publicTitles("fr")).isEmpty();

        // Passage du planificateur à la minute programmée (cron « 0 * * * * * ») : publiée.
        assertThat(service.publishDue(at)).isEqualTo(1);
        assertThat(status(editor, id)).isEqualTo("PUBLISHED");
        assertThat(publicTitles("fr")).containsExactly("Rentrée");
        assertThat(service.publishDue(at.plusSeconds(60))).isZero(); // idempotent
    }

    @Test
    void scheduledNewsStaysHiddenAfterItsTimeUntilThePublisherRuns() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));
        expected(schedule(editor, id, Instant.now().plus(2, ChronoUnit.MINUTES).toString()), HttpStatus.OK);

        assertThat(publicTitles("fr")).isEmpty();
        expected(publicPage("rentree", "fr"), HttpStatus.NOT_FOUND);
    }

    @Test
    void dateInThePastOrCurrentMinuteIsRefused() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));

        var past = schedule(editor, id, Instant.now().minus(1, ChronoUnit.HOURS).toString());
        expected(past, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(past)).containsEntry("scheduledFor", "La date de publication doit être dans le futur");

        var now = schedule(editor, id, Instant.now().toString());
        expected(now, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(status(editor, id)).isEqualTo("DRAFT");
    }

    @Test
    void incompleteNewsCannotBeScheduled() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Rentrée"));
        var response =
                schedule(editor, id, Instant.now().plus(1, ChronoUnit.DAYS).toString());
        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKeys("summary.fr", "body.fr", "coverId");
    }

    @Test
    void scheduledNewsMustKeepItsPhoto() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));
        expected(schedule(editor, id, Instant.now().plus(1, ChronoUnit.DAYS).toString()), HttpStatus.OK);
        var withoutPhoto = new NewsData()
                .title("Rentrée", null)
                .text("summary", "Résumé.", null)
                .text("body", "Texte.", null)
                .version(currentVersion(editor, id));

        var response = save(editor, id, withoutPhoto);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKey("coverId");
    }

    @Test
    void unscheduleReturnsToDraft() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));
        var at = Instant.now().plus(2, ChronoUnit.MINUTES);
        schedule(editor, id, at.toString());

        expected(action(editor, id, "unschedule", currentVersion(editor, id)), HttpStatus.OK);

        assertThat(status(editor, id)).isEqualTo("DRAFT");
        assertThat(service.publishDue(at.plus(5, ChronoUnit.MINUTES))).isZero();
    }

    @Test
    void automaticPublicationIsLoggedInTheNameOfTheSchedulingUser() {
        var editor = openSession("EDITOR");
        var id = createId(editor.browser(), publishable("Rentrée"));
        var at = Instant.now().plus(2, ChronoUnit.MINUTES).truncatedTo(ChronoUnit.MINUTES);
        schedule(editor.browser(), id, at.toString());

        service.publishDue(at);

        var actor = jdbc.queryForObject(
                "select user_id from audit_log where action = 'news.published' order by id desc limit 1",
                java.util.UUID.class);
        assertThat(actor).isEqualTo(editor.id());
        assertThat(auditLogLabels("news.published")).containsExactly("Actualité « Rentrée » : publiée (programmation)");
    }
}
