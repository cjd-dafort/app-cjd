package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.media.api.UsageMedia;
import mr.cjd.site.media.domain.MediaErrors;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Les refus de la SPEC 003 portent le bon statut et le message français attendu (data-model.md). */
class MediaApiErrorTests {

    @Test
    void weightMessageStatesRouteLimit() {
        var general = ApiError.fileTooLarge(DataSize.ofMegabytes(15));
        assertThat(general.status().value()).isEqualTo(413);
        assertThat(general.getMessage()).isEqualTo("Le fichier dépasse 15 Mo");
        assertThat(ApiError.fileTooLarge(FileLimits.LOGO).getMessage()).isEqualTo("Le fichier dépasse 2 Mo");
    }

    @Test
    void formatRejectionsHaveRightStatusesAndMessages() {
        assertThat(MediaErrors.typeNotAccepted().status().value()).isEqualTo(415);
        assertThat(MediaErrors.typeNotAccepted().getMessage())
                .isEqualTo("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
        assertThat(MediaErrors.heic().status().value()).isEqualTo(415);
        assertThat(MediaErrors.heic().getMessage())
                .isEqualTo("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
        assertThat(MediaErrors.svgReservedToLogos().getMessage()).isEqualTo("Le format SVG est réservé aux logos.");
        assertThat(MediaErrors.svgNotAllowed().getMessage()).isEqualTo("Ce SVG contient des éléments non autorisés.");
        assertThat(MediaErrors.imageUnreadable().status().value()).isEqualTo(422);
        assertThat(MediaErrors.imageUnreadable().getMessage()).isEqualTo("Ce fichier n'est pas une image lisible.");
        assertThat(MediaErrors.imageTooLarge(40_000_000).getMessage())
                .isEqualTo("L'image est trop grande (40 millions de pixels au maximum).");
        assertThat(MediaErrors.accessReservedToAdmins().status().value()).isEqualTo(403);
        assertThat(MediaErrors.accessReservedToAdmins().getMessage()).isEqualTo("Accès réservé aux administrateurs.");
    }

    @Test
    void conflictsCarryTheirDetails() {
        var usages = List.of(new UsageMedia("ACTION", "42", "Distribution de fournitures"));
        var used = MediaErrors.used(usages);
        assertThat(used.status().value()).isEqualTo(409);
        assertThat(used.getMessage()).contains("Distribution de fournitures");
        assertThat(used.properties()).containsEntry("usages", usages);

        var when = Instant.parse("2026-10-09T10:00:00Z");
        var concurrent = MediaErrors.concurrentModification("Salou Camara", when);
        assertThat(concurrent.status().value()).isEqualTo(409);
        assertThat(concurrent.properties())
                .containsEntry("updatedBy", "Salou Camara")
                .containsEntry("updatedAt", when);
    }
}
