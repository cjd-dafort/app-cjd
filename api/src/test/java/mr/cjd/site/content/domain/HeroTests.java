package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import org.junit.jupiter.api.Test;

/** Les 5 lignes du tableau « États et transitions » de data-model.md. */
class HeroTests {

    private static final UUID AUTHOR = UUID.randomUUID();
    private static final Instant T1 = Instant.parse("2026-10-09T10:00:00Z");
    private static final Instant T2 = Instant.parse("2026-10-09T11:00:00Z");
    private static final Instant T3 = Instant.parse("2026-10-09T12:00:00Z");

    private static HeroContent content(String title) {
        return new HeroContent(new BilingualText(title, null), null, null, null, null, null);
    }

    @Test
    void row1NothingSavedNorPublished() {
        var hero = Hero.empty();

        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(hero.isPublished()).isFalse();
        assertThat(hero.hasDraft()).isFalse();
        assertThat(hero.workingVersion()).isEqualTo(HeroContent.EMPTY);
    }

    @Test
    void row2SavedButNeverPublished() {
        var hero = Hero.empty();

        var change = hero.saveDraft(content("Titre"), AUTHOR, T1);

        assertThat(change).isTrue();
        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.DRAFT);
        assertThat(hero.hasDraft()).isTrue();
        assertThat(hero.isPublished()).isFalse();
        assertThat(hero.workingVersion()).isEqualTo(content("Titre"));
        assertThat(hero.contentPublished()).isEqualTo(HeroContent.EMPTY);
        assertThat(hero.getUpdatedBy()).isEqualTo(AUTHOR);
        assertThat(hero.getUpdatedAt()).isEqualTo(T1);
    }

    @Test
    void row3PublishedWithNothingChangedSince() {
        var hero = Hero.empty();
        hero.saveDraft(content("Titre"), AUTHOR, T1);

        hero.publish(AUTHOR, T2);

        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(hero.hasDraft()).isFalse();
        assertThat(hero.isPublished()).isTrue();
        assertThat(hero.contentPublished()).isEqualTo(content("Titre"));
        assertThat(hero.getPublishedBy()).isEqualTo(AUTHOR);
        assertThat(hero.getPublishedAt()).isEqualTo(T2);
    }

    @Test
    void row4PublishedThenModifiedAndSaved() {
        var hero = Hero.empty();
        hero.saveDraft(content("Titre"), AUTHOR, T1);
        hero.publish(AUTHOR, T2);

        hero.saveDraft(content("Nouveau titre"), AUTHOR, T3);

        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.PUBLISHED_MODIFIED);
        assertThat(hero.hasDraft()).isTrue();
        assertThat(hero.workingVersion()).isEqualTo(content("Nouveau titre"));
        assertThat(hero.contentPublished()).isEqualTo(content("Titre")); // le site garde l'ancienne version
        assertThat(hero.getUpdatedAt()).isEqualTo(T3);
    }

    @Test
    void row5PublishedModifiedAndRestoredToIdentical() {
        var hero = Hero.empty();
        hero.saveDraft(content("Titre"), AUTHOR, T1);
        hero.publish(AUTHOR, T2);
        hero.saveDraft(content("Nouveau titre"), AUTHOR, T3);

        hero.saveDraft(content("Titre"), AUTHOR, T3);

        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.PUBLISHED);
        assertThat(hero.hasDraft()).isFalse();
        assertThat(hero.workingVersion()).isEqualTo(content("Titre"));
    }

    @Test
    void savingWithoutChangeTouchesNeitherAuthorNorDate() {
        var hero = Hero.empty();
        hero.saveDraft(content("Titre"), AUTHOR, T1);

        var other = UUID.randomUUID();
        var change = hero.saveDraft(content("Titre"), other, T3);

        assertThat(change).isFalse();
        assertThat(hero.getUpdatedBy()).isEqualTo(AUTHOR);
        assertThat(hero.getUpdatedAt()).isEqualTo(T1);
    }

    @Test
    void clearAll_beforeFirstPublication_deletesDraft() {
        var hero = Hero.empty();
        hero.saveDraft(content("Titre"), AUTHOR, T1);

        hero.saveDraft(HeroContent.EMPTY, AUTHOR, T2);

        assertThat(hero.hasDraft()).isFalse();
        assertThat(hero.getStatus()).isEqualTo(PublicationStatus.DRAFT);
    }

    @Test
    void publishingWithoutDraftIsRejected() {
        var hero = Hero.empty();

        assertThatThrownBy(() -> hero.publish(AUTHOR, T1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Aucune modification à publier");
    }
}
