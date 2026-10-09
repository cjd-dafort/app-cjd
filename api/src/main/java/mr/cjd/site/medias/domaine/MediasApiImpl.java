package mr.cjd.site.medias.domaine;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.medias.api.ImagePublique;
import mr.cjd.site.medias.api.MediasApi;
import mr.cjd.site.medias.api.StockageMedias;
import mr.cjd.site.medias.infra.MediaRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class MediasApiImpl implements MediasApi {

    private final MediaRepository medias;
    private final StockageMedias stockage;

    MediasApiImpl(MediaRepository medias, StockageMedias stockage) {
        this.medias = medias;
        this.stockage = stockage;
    }

    @Override
    @Transactional(readOnly = true)
    public ImagePublique image(UUID mediaId, Langue langue) {
        var media =
                medias.findById(mediaId).orElseThrow(() -> new IllegalArgumentException("Média inconnu : " + mediaId));
        var description = langue == Langue.AR ? media.getAltAr() : media.getAltFr();
        boolean absente = description == null || description.isBlank();
        var alt = absente ? "" : description;

        if (media.estSvg()) {
            var svg = media.getVariantes().get(0);
            return new ImagePublique(url(svg), "", "", media.getLargeur(), media.getHauteur(), alt, absente);
        }
        var webp = parFormat(media.getVariantes(), "webp");
        var jpeg = parFormat(media.getVariantes(), "jpg");
        var repli = jpeg.get(jpeg.size() / 2); // JPEG médian : 960 px quand trois largeurs existent
        return new ImagePublique(
                url(repli), srcset(webp), srcset(jpeg), repli.largeur(), repli.hauteur(), alt, absente);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> emplacementDe(UUID mediaId) {
        return medias.findById(mediaId).map(media -> media.getEmplacement().name());
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> sansDescriptionFr(Collection<UUID> mediaIds) {
        return medias.findAllById(mediaIds).stream()
                .filter(m -> m.getAltFr() == null || m.getAltFr().isBlank())
                .map(Media::getId)
                .collect(Collectors.toSet());
    }

    private static List<VarianteMedia> parFormat(List<VarianteMedia> variantes, String format) {
        return variantes.stream()
                .filter(v -> v.format().equals(format))
                .sorted(Comparator.comparingInt(VarianteMedia::largeur))
                .toList();
    }

    private String srcset(List<VarianteMedia> variantes) {
        return variantes.stream().map(v -> url(v) + " " + v.largeur() + "w").collect(Collectors.joining(", "));
    }

    private String url(VarianteMedia variante) {
        return stockage.urlPublique(variante.cle()).toString();
    }
}
