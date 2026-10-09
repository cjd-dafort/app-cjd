package mr.cjd.site.medias.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;

class EmplacementTests {

    @Test
    void lAccrocheLesActionsEtLesActualitesSontEnTroisDeux() {
        for (var e : new Emplacement[] {Emplacement.ACCROCHE, Emplacement.ACTION, Emplacement.ACTUALITE}) {
            assertThat(e.ratio()).as(e.name()).isEqualTo("3:2");
        }
    }

    @Test
    void lesPortraitsEtLesLogosSontCarres() {
        for (var e : new Emplacement[] {Emplacement.PORTRAIT, Emplacement.LOGO_CLUB, Emplacement.LOGO_PARTENAIRE}) {
            assertThat(e.ratio()).as(e.name()).isEqualTo("1:1");
        }
    }

    @Test
    void leSvgEstReserveAuxLogos() {
        var avecSvg = Arrays.stream(Emplacement.values())
                .filter(Emplacement::accepteSvg)
                .toList();
        assertThat(avecSvg).containsExactlyInAnyOrder(Emplacement.LOGO_CLUB, Emplacement.LOGO_PARTENAIRE);
    }

    @Test
    void seulLeLogoDuClubEstReserveAuxAdministrateurs() {
        var reserves = Arrays.stream(Emplacement.values())
                .filter(Emplacement::reserveAuxAdministrateurs)
                .toList();
        assertThat(reserves).containsExactly(Emplacement.LOGO_CLUB);
    }
}
