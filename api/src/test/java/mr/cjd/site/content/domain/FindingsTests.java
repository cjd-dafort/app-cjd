package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import org.junit.jupiter.api.Test;

/** Transitions de la version de travail et de la version publiée (data-model.md « États et transitions »). */
class FindingsTests {

    private static final UUID ACTOR = UUID.randomUUID();
    private static final Instant T0 = Instant.parse("2026-10-11T10:00:00Z");

    private static FindingsContent content(String title) {
        return new FindingsContent(
                new BilingualText(title, null),
                new BilingualText("Texte", null),
                List.of(new KeyFigure("14 %", new BilingualText("au concours", "مسابقة"))),
                List.of(new ExamResult(11, 34, new BilingualText("bac", "باك"), true)));
    }

    @Test
    void newFindingsIsEmptyDraft() {
        var findings = Findings.empty();

        assertThat(findings.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(findings.workingVersion().empty()).isTrue();
        assertThat(findings.hasDraft()).isFalse();
    }

    @Test
    void saveThenPublishCopiesWorkingVersion() {
        var findings = Findings.empty();

        assertThat(findings.saveDraft(content("Titre"), ACTOR, T0)).isTrue();
        assertThat(findings.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(findings.contentPublished().empty()).isTrue();

        findings.publish(ACTOR, T0);

        assertThat(findings.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(findings.contentPublished()).isEqualTo(content("Titre"));
        assertThat(findings.hasDraft()).isFalse();
        assertThat(findings.contentPublished().toConfirmCount()).isEqualTo(1);
    }

    @Test
    void modifyingAfterPublicationThenRevertingRemovesDraft() {
        var findings = Findings.empty();
        findings.saveDraft(content("Titre"), ACTOR, T0);
        findings.publish(ACTOR, T0);

        findings.saveDraft(content("Autre titre"), ACTOR, T0);
        assertThat(findings.getStatus()).isEqualTo(PublicationStatus.PUBLISHED_MODIFIED);

        findings.saveDraft(content("Titre"), ACTOR, T0);
        assertThat(findings.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(findings.hasDraft()).isFalse();
    }

    @Test
    void unchangedSaveChangesNothing() {
        var findings = Findings.empty();
        findings.saveDraft(content("Titre"), ACTOR, T0);

        assertThat(findings.saveDraft(content("Titre"), UUID.randomUUID(), T0.plusSeconds(60)))
                .isFalse();
        assertThat(findings.getUpdatedBy()).isEqualTo(ACTOR);
    }

    @Test
    void publishWithoutDraftIsRefused() {
        assertThatThrownBy(() -> Findings.empty().publish(ACTOR, T0)).isInstanceOf(IllegalStateException.class);
    }
}
