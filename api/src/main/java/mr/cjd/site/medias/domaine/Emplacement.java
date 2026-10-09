package mr.cjd.site.medias.domaine;

/**
 * Endroit d'un contenu qui reçoit un média. Impose le ratio du recadrage (FR-006), l'acceptation du SVG (FR-008) et,
 * pour le logo du club, la réservation à l'administrateur (écran des paramètres).
 */
public enum Emplacement {
    ACCROCHE(3, 2, false, false),
    ACTION(3, 2, false, false),
    /** Couverture d'actualité : ratio 3:2 par hypothèse (research.md R-08), à confirmer par la SPEC 010. */
    ACTUALITE(3, 2, false, false),
    PORTRAIT(1, 1, false, false),
    LOGO_CLUB(1, 1, true, true),
    LOGO_PARTENAIRE(1, 1, true, false);

    private final int ratioLargeur;
    private final int ratioHauteur;
    private final boolean accepteSvg;
    private final boolean reserveAdministrateurs;

    Emplacement(int ratioLargeur, int ratioHauteur, boolean accepteSvg, boolean reserveAdministrateurs) {
        this.ratioLargeur = ratioLargeur;
        this.ratioHauteur = ratioHauteur;
        this.accepteSvg = accepteSvg;
        this.reserveAdministrateurs = reserveAdministrateurs;
    }

    public int ratioLargeur() {
        return ratioLargeur;
    }

    public int ratioHauteur() {
        return ratioHauteur;
    }

    /** « 3:2 » ou « 1:1 ». */
    public String ratio() {
        return ratioLargeur + ":" + ratioHauteur;
    }

    public boolean accepteSvg() {
        return accepteSvg;
    }

    public boolean reserveAuxAdministrateurs() {
        return reserveAdministrateurs;
    }
}
