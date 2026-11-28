package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import org.junit.jupiter.api.Test;

/** research.md R4 : slug tiré du titre français, unique. */
class SlugsTest {

    @Test
    void slugIsAsciiLowercaseWithDashes() {
        assertThat(Slugs.of("Les cours de vacances ont démarré à Dafort !"))
                .isEqualTo("les-cours-de-vacances-ont-demarre-a-dafort");
        assertThat(Slugs.of("Journée « Éducation pour tous » — 2025")).isEqualTo("journee-education-pour-tous-2025");
        assertThat(Slugs.of("Œuvre & cœur")).isEqualTo("oeuvre-coeur");
    }

    @Test
    void titleWithoutLatinLettersGivesFallback() {
        assertThat(Slugs.of("انطلاق دروس العطلة")).isEqualTo("actualite");
        assertThat(Slugs.of(null)).isEqualTo("actualite");
    }

    @Test
    void slugIsCutAt80CharactersWithoutTrailingDash() {
        var slug = Slugs.of("a".repeat(79) + " bcd");
        assertThat(slug).hasSizeLessThanOrEqualTo(80).doesNotEndWith("-");
    }

    @Test
    void collisionAddsNumberedSuffix() {
        var taken = Set.of("rentree", "rentree-2");
        assertThat(Slugs.unique("rentree", taken::contains)).isEqualTo("rentree-3");
        assertThat(Slugs.unique("bac", taken::contains)).isEqualTo("bac");
    }
}
