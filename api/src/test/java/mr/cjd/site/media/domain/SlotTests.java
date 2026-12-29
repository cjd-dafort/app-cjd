package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SlotTests {

    @Test
    @DisplayName("SPEC 003.1 : la bannière d'accueil est en 16:9")
    void heroIsSixteenByNine() {
        assertThat(Slot.HERO.ratio()).hasToString("27:20");
        assertThat(Slot.HERO.featuredRatio()).isEmpty();
    }

    @Test
    void actionsAndNewsAreTwelveBySeven() {
        for (var e : new Slot[] {Slot.ACTION, Slot.NEWS}) {
            assertThat(e.ratio()).as(e.name()).hasToString("12:7");
        }
    }

    @Test
    @DisplayName("SPEC 003.1 : seule l'action a un second cadrage, en 16:9")
    void onlyActionHasAFeaturedRatio() {
        assertThat(Slot.ACTION.featuredRatio()).contains(Ratio.WIDE);
        Arrays.stream(Slot.values())
                .filter(e -> e != Slot.ACTION)
                .forEach(e -> assertThat(e.featuredRatio()).as(e.name()).isEmpty());
    }

    @Test
    void portraitsAndLogosAreSquare() {
        for (var e : new Slot[] {Slot.PORTRAIT, Slot.CLUB_LOGO, Slot.PARTNER_LOGO}) {
            assertThat(e.ratio()).as(e.name()).hasToString("1:1");
        }
    }

    @Test
    void svgIsReservedToLogos() {
        var withSvg = Arrays.stream(Slot.values()).filter(Slot::acceptedSvg).toList();
        assertThat(withSvg).containsExactlyInAnyOrder(Slot.CLUB_LOGO, Slot.PARTNER_LOGO);
    }

    @Test
    void onlyClubLogoIsReservedToAdmins() {
        var reserves =
                Arrays.stream(Slot.values()).filter(Slot::reservedToAdmins).toList();
        assertThat(reserves).containsExactly(Slot.CLUB_LOGO);
    }
}
