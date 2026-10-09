package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.medias.api.UsageMedia;
import mr.cjd.site.medias.domaine.ErreursMedias;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Les refus de la SPEC 003 portent le bon statut et le message français attendu (data-model.md). */
class ErreurApiMediasTests {

    @Test
    void leMessageDePoidsIndiqueLaLimiteDeLaRoute() {
        var generale = ErreurApi.fichierTropGros(DataSize.ofMegabytes(15));
        assertThat(generale.statut().value()).isEqualTo(413);
        assertThat(generale.getMessage()).isEqualTo("Le fichier dépasse 15 Mo");
        assertThat(ErreurApi.fichierTropGros(LimitesFichiers.LOGO).getMessage()).isEqualTo("Le fichier dépasse 2 Mo");
    }

    @Test
    void lesRefusDeFormatOntLesBonsStatutsEtMessages() {
        assertThat(ErreursMedias.typeNonAccepte().statut().value()).isEqualTo(415);
        assertThat(ErreursMedias.typeNonAccepte().getMessage())
                .isEqualTo("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
        assertThat(ErreursMedias.heic().statut().value()).isEqualTo(415);
        assertThat(ErreursMedias.heic().getMessage())
                .isEqualTo("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
        assertThat(ErreursMedias.svgReserveAuxLogos().getMessage()).isEqualTo("Le format SVG est réservé aux logos.");
        assertThat(ErreursMedias.svgNonAutorise().getMessage())
                .isEqualTo("Ce SVG contient des éléments non autorisés.");
        assertThat(ErreursMedias.imageIllisible().statut().value()).isEqualTo(422);
        assertThat(ErreursMedias.imageIllisible().getMessage()).isEqualTo("Ce fichier n'est pas une image lisible.");
        assertThat(ErreursMedias.imageTropGrande(40_000_000).getMessage())
                .isEqualTo("L'image est trop grande (40 millions de pixels au maximum).");
        assertThat(ErreursMedias.accesReserveAuxAdministrateurs().statut().value())
                .isEqualTo(403);
        assertThat(ErreursMedias.accesReserveAuxAdministrateurs().getMessage())
                .isEqualTo("Accès réservé aux administrateurs.");
    }

    @Test
    void lesConflitsPortentLeursDetails() {
        var usages = List.of(new UsageMedia("ACTION", "42", "Distribution de fournitures"));
        var utilise = ErreursMedias.utilise(usages);
        assertThat(utilise.statut().value()).isEqualTo(409);
        assertThat(utilise.getMessage()).contains("Distribution de fournitures");
        assertThat(utilise.proprietes()).containsEntry("usages", usages);

        var quand = Instant.parse("2026-10-09T10:00:00Z");
        var concurrent = ErreursMedias.modificationConcurrente("Salou Camara", quand);
        assertThat(concurrent.statut().value()).isEqualTo(409);
        assertThat(concurrent.proprietes())
                .containsEntry("modifiePar", "Salou Camara")
                .containsEntry("modifieLe", quand);
    }
}
