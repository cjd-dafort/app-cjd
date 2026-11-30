package mr.cjd.site.media.domain;

/**
 * Endroit d'un contenu qui reçoit un média. Impose le ratio du recadrage (FR-006), l'acceptation du SVG (FR-008) et,
 * pour le logo du club, la réservation à l'administrateur (écran des paramètres).
 */
public enum Slot {
    HERO(3, 2, false, false),
    ACTION(3, 2, false, false),
    /** Couverture d'actualité : 3:2 (maquettes SPEC 010), plus une image de partage 1200 × 630 tirée de la zone. */
    NEWS(3, 2, false, false),
    PORTRAIT(1, 1, false, false),
    CLUB_LOGO(1, 1, true, true),
    PARTNER_LOGO(1, 1, true, false);

    private final int widthRatio;
    private final int heightRatio;
    private final boolean acceptedSvg;
    private final boolean reservedToAdmins;

    Slot(int widthRatio, int heightRatio, boolean acceptedSvg, boolean reservedToAdmins) {
        this.widthRatio = widthRatio;
        this.heightRatio = heightRatio;
        this.acceptedSvg = acceptedSvg;
        this.reservedToAdmins = reservedToAdmins;
    }

    public int widthRatio() {
        return widthRatio;
    }

    public int heightRatio() {
        return heightRatio;
    }

    /** « 3:2 » ou « 1:1 ». */
    public String ratio() {
        return widthRatio + ":" + heightRatio;
    }

    public boolean acceptedSvg() {
        return acceptedSvg;
    }

    public boolean reservedToAdmins() {
        return reservedToAdmins;
    }
}
