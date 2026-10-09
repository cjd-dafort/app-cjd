package mr.cjd.site.medias.domaine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.commun.ErreurApi;
import org.junit.jupiter.api.Test;

class RecadrageTests {

    @Test
    void uneZoneDansLImageAuBonRatioEstValide() {
        assertThatCode(() -> new Recadrage(10, 20, 300, 200).valider(Emplacement.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Recadrage(0, 0, 400, 400).valider(Emplacement.PORTRAIT, 400, 400))
                .doesNotThrowAnyException();
    }

    @Test
    void unArrondiDUnPixelEstTolere() {
        // 301 × 2/3 = 200,67 : 201 ou 200 passent, 203 non.
        assertThatCode(() -> new Recadrage(0, 0, 301, 201).valider(Emplacement.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Recadrage(0, 0, 301, 200).valider(Emplacement.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> new Recadrage(0, 0, 301, 203).valider(Emplacement.ACTION, 1000, 800))
                .isInstanceOf(ErreurApi.class);
    }

    @Test
    void unMauvaisRatioEstRefuseAvecLeChampRecadrage() {
        assertThatThrownBy(() -> new Recadrage(0, 0, 300, 300).valider(Emplacement.ACTION, 1000, 800))
                .isInstanceOfSatisfying(ErreurApi.class, e -> {
                    assertThat(e.statut().value()).isEqualTo(422);
                    assertThat(e.erreurs())
                            .extracting(ErreurApi.ErreurChamp::champ)
                            .containsExactly("recadrage");
                    assertThat(e.getMessage()).contains("3:2");
                });
        assertThatThrownBy(() -> new Recadrage(0, 0, 300, 200).valider(Emplacement.PORTRAIT, 1000, 800))
                .isInstanceOf(ErreurApi.class);
    }

    @Test
    void uneZoneHorsImageOuTropPetiteEstRefusee() {
        assertThatThrownBy(() -> new Recadrage(900, 0, 300, 200).valider(Emplacement.ACTION, 1000, 800))
                .isInstanceOf(ErreurApi.class);
        assertThatThrownBy(() -> new Recadrage(0, 700, 300, 200).valider(Emplacement.ACTION, 1000, 800))
                .isInstanceOf(ErreurApi.class);
        assertThatThrownBy(() -> new Recadrage(-1, 0, 300, 200).valider(Emplacement.ACTION, 1000, 800))
                .isInstanceOf(ErreurApi.class);
        assertThatThrownBy(() -> new Recadrage(0, 0, 31, 31).valider(Emplacement.PORTRAIT, 1000, 800))
                .isInstanceOf(ErreurApi.class);
    }

    @Test
    void leCentrageProduitLaPlusGrandeZoneAuBonRatio() {
        var paysage = Recadrage.centre(Emplacement.ACTION, 4000, 2000); // plus large que 3:2
        assertThat(paysage).isEqualTo(new Recadrage(500, 0, 3000, 2000));
        var portrait = Recadrage.centre(Emplacement.ACTION, 2000, 4000); // plus haut que 3:2
        assertThat(portrait).isEqualTo(new Recadrage(0, 1333, 2000, 1333));
        var carre = Recadrage.centre(Emplacement.PORTRAIT, 4000, 3000);
        assertThat(carre).isEqualTo(new Recadrage(500, 0, 3000, 3000));
        // Le recadrage par défaut est toujours valide.
        for (var e : Emplacement.values()) {
            var zone = Recadrage.centre(e, 4032, 3024);
            assertThatCode(() -> zone.valider(e, 4032, 3024)).doesNotThrowAnyException();
        }
    }
}
