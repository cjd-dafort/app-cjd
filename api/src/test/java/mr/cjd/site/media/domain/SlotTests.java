package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;

class SlotTests {

    @Test
    void heroActionsAndNewsAreThreeByTwo() {
        for (var e : new Slot[] {Slot.HERO, Slot.ACTION, Slot.NEWS}) {
            assertThat(e.ratio()).as(e.name()).isEqualTo("3:2");
        }
    }

    @Test
    void portraitsAndLogosAreSquare() {
        for (var e : new Slot[] {Slot.PORTRAIT, Slot.CLUB_LOGO, Slot.PARTNER_LOGO}) {
            assertThat(e.ratio()).as(e.name()).isEqualTo("1:1");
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
