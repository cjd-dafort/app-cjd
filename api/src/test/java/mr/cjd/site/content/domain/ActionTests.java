package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import org.junit.jupiter.api.Test;

/** data-model.md « États et transitions » : création, enregistrement, publication, dépublication. */
class ActionTests {

    private static final UUID ACTOR = UUID.randomUUID();
    private static final Instant WHEN = Instant.parse("2026-10-11T10:00:00Z");

    private static ActionContent content(String title, int year, boolean featured) {
        return new ActionContent(
                UUID.randomUUID(),
                LocalDate.parse("2026-07-04"),
                year,
                null,
                new BilingualText(title, "ع"),
                null,
                null,
                featured,
                List.of(new ActionResult("11 / 34", new BilingualText("admis", "ناجح"))));
    }

    @Test
    void newActionIsDraftWithWorkingVersion() {
        var action = Action.create(content("A", 2025, false), ACTOR, WHEN);

        assertThat(action.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(action.isOnline()).isFalse();
        assertThat(action.workingVersion().title().fr()).isEqualTo("A");
        assertThat(action.contentPublished().title().fr()).isNull();
        assertThat(action.groupYear()).isEqualTo(2025);
    }

    @Test
    void publishCopiesDraftAndTakesNextPosition() {
        var action = Action.create(content("A", 2025, false), ACTOR, WHEN);

        action.publish(ACTOR, WHEN, 3);

        assertThat(action.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(action.hasDraft()).isFalse();
        assertThat(action.contentPublished().results()).hasSize(1);
        assertThat(action.getPosition()).isEqualTo(3);
        assertThatThrownBy(() -> action.publish(ACTOR, WHEN, 4)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void savingAfterPublicationMarksModifiedAndRevertingClearsDraft() {
        var action = Action.create(content("A", 2025, false), ACTOR, WHEN);
        action.publish(ACTOR, WHEN, 0);
        var published = action.contentPublished();

        action.saveDraft(content("B", 2025, false), ACTOR, WHEN);
        assertThat(action.getStatus()).isEqualTo(PublicationStatus.PUBLISHED_MODIFIED);

        action.saveDraft(published, ACTOR, WHEN);
        assertThat(action.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(action.hasDraft()).isFalse();
    }

    @Test
    void republishingInSameYearKeepsPosition() {
        var action = Action.create(content("A", 2025, false), ACTOR, WHEN);
        action.publish(ACTOR, WHEN, 2);
        action.saveDraft(content("B", 2025, false), ACTOR, WHEN);

        action.publish(ACTOR, WHEN, 9);

        assertThat(action.getPosition()).isEqualTo(2);
    }

    @Test
    void unpublishKeepsContentAsDraft() {
        var action = Action.create(content("A", 2025, true), ACTOR, WHEN);
        action.publish(ACTOR, WHEN, 0);

        action.unpublish(ACTOR, WHEN);

        assertThat(action.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(action.isOnline()).isFalse();
        assertThat(action.workingVersion().title().fr()).isEqualTo("A");
        assertThat(action.contentPublished().title().fr()).isNull();
        assertThat(action.contentPublished().featured()).isFalse();
    }
}
