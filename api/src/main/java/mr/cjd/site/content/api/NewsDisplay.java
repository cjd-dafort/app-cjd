package mr.cjd.site.content.api;

import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.media.api.PublicImage;
import mr.cjd.site.media.api.ShareImage;

/** Ce que le site affiche des actualités, dans une langue (contracts/news-api.yaml). */
public final class NewsDisplay {

    private NewsDisplay() {}

    /** Carte d'une actualité (accueil, « Autres actualités »). {@code cover} est {@code null} sans image. */
    public record Card(String slug, LocalDate displayDate, String title, String summary, PublicImage cover) {}

    /**
     * Page d'une actualité. {@code bodyHtml} est déjà nettoyé (balises {@code p, strong, em, ul, ol, li, a, br}) ;
     * {@code shareImage} est l'image Open Graph absolue, {@code null} sans couverture (aucune image inventée) ;
     * {@code hasArabic} dit si la version arabe existe (lien de langue) ; {@code others} : deux autres actualités au plus.
     */
    public record Page(
            String slug,
            LocalDate displayDate,
            String title,
            String summary,
            PublicImage cover,
            String bodyHtml,
            ShareImage shareImage,
            boolean hasArabic,
            List<Card> others) {}
}
