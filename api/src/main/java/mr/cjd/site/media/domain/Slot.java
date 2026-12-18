package mr.cjd.site.media.domain;

import java.util.Optional;

/**
 * Endroit d'un contenu qui reçoit un média. Impose le format du recadrage (SPEC 003 FR-006, amendé par la SPEC 003.1 :
 * bannière d'accueil en 16:9, second cadrage 16:9 « mise en avant » pour une action), l'acceptation du SVG (FR-008) et,
 * pour le logo du club, la réservation à l'administrateur (écran des paramètres).
 */
public enum Slot {
    HERO(Ratio.WIDE, null, false, false),
    /** Carte d'action en 3:2 ; grand format 16:9 quand l'action est mise en avant (SPEC 003.1). */
    ACTION(Ratio.LANDSCAPE, Ratio.WIDE, false, false),
    /** Couverture d'actualité : 3:2 (maquettes SPEC 010), plus une image de partage 1200 × 630 tirée de la zone. */
    NEWS(Ratio.LANDSCAPE, null, false, false),
    PORTRAIT(Ratio.SQUARE, null, false, false),
    CLUB_LOGO(Ratio.SQUARE, null, true, true),
    PARTNER_LOGO(Ratio.SQUARE, null, true, false);

    private final Ratio ratio;
    private final Ratio featuredRatio;
    private final boolean acceptedSvg;
    private final boolean reservedToAdmins;

    Slot(Ratio ratio, Ratio featuredRatio, boolean acceptedSvg, boolean reservedToAdmins) {
        this.ratio = ratio;
        this.featuredRatio = featuredRatio;
        this.acceptedSvg = acceptedSvg;
        this.reservedToAdmins = reservedToAdmins;
    }

    /** Format du cadrage principal. */
    public Ratio ratio() {
        return ratio;
    }

    /** Format du cadrage « mise en avant », s'il existe pour cet emplacement (action : 16:9). */
    public Optional<Ratio> featuredRatio() {
        return Optional.ofNullable(featuredRatio);
    }

    public int widthRatio() {
        return ratio.w();
    }

    public int heightRatio() {
        return ratio.h();
    }

    public boolean acceptedSvg() {
        return acceptedSvg;
    }

    public boolean reservedToAdmins() {
        return reservedToAdmins;
    }
}
