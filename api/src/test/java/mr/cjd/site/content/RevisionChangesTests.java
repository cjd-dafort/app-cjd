package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.content.domain.ActionContent;
import mr.cjd.site.content.domain.ActionResult;
import mr.cjd.site.content.domain.RevisionChanges;
import mr.cjd.site.content.domain.RevisionChanges.Change;
import mr.cjd.site.content.domain.RevisionChanges.Kind;
import org.junit.jupiter.api.Test;

/** SPEC 006.2, FR-005 : ce qui a changé entre deux contenus d'action (R-04). */
class RevisionChangesTests {

    private static final UUID PHOTO = UUID.fromString("00000000-0000-7000-8000-0000000000a1");

    private static ActionContent base() {
        return new ActionContent(
                PHOTO,
                LocalDate.of(2026, 7, 4),
                2025,
                new BilingualText("Dafort", "دافورت"),
                new BilingualText("Journée", null),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of());
    }

    private static ActionResult result(int admitted) {
        return new ActionResult(admitted + " / 34", new BilingualText("Admis", "ناجحون"));
    }

    @Test
    void identicalContentsHaveNoChange() {
        assertThat(RevisionChanges.between(base(), base())).isEmpty();
    }

    @Test
    void arabicTitleAddedIsNamedByFieldAndLanguage() {
        var now = new ActionContent(
                PHOTO,
                base().date(),
                2025,
                base().place(),
                new BilingualText("Journée", "يوم"),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of());

        assertThat(RevisionChanges.between(base(), now)).containsExactly(new Change("title", "ar", Kind.ADDED, null));
    }

    @Test
    void replacedPhotoAndClearedTextAreReported() {
        var now = new ActionContent(
                UUID.randomUUID(),
                base().date(),
                2025,
                new BilingualText("Dafort", null),
                base().title(),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of());

        assertThat(RevisionChanges.between(base(), now))
                .containsExactly(
                        new Change("photo", null, Kind.MODIFIED, null), new Change("place", "ar", Kind.REMOVED, null));
    }

    @Test
    void twoResultsAddedAreCounted() {
        var now = new ActionContent(
                PHOTO,
                base().date(),
                2025,
                base().place(),
                base().title(),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of(result(11), result(12)));

        assertThat(RevisionChanges.between(base(), now)).containsExactly(new Change("results", null, Kind.ADDED, 2));
    }

    @Test
    void modifiedAndRemovedResultsAreCountedSeparately() {
        var before = new ActionContent(
                PHOTO,
                base().date(),
                2025,
                base().place(),
                base().title(),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of(result(11), result(12), result(13)));
        var now = new ActionContent(
                PHOTO,
                base().date(),
                2025,
                base().place(),
                base().title(),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                false,
                List.of(result(10)));

        assertThat(RevisionChanges.between(before, now))
                .containsExactly(
                        new Change("results", null, Kind.REMOVED, 2), new Change("results", null, Kind.MODIFIED, 1));
    }

    @Test
    void featuredToggledIsReported() {
        var on = new ActionContent(
                PHOTO,
                base().date(),
                2025,
                base().place(),
                base().title(),
                BilingualText.EMPTY,
                BilingualText.EMPTY,
                true,
                List.of());

        assertThat(RevisionChanges.between(base(), on)).containsExactly(new Change("featured", null, Kind.ADDED, null));
        assertThat(RevisionChanges.between(on, base()))
                .containsExactly(new Change("featured", null, Kind.REMOVED, null));
    }
}
