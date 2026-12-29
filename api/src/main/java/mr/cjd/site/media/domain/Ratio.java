package mr.cjd.site.media.domain;

/** Format d'un cadrage, largeur sur hauteur ({@code 27:20}, {@code 12:7}, {@code 1:1}…). SPEC 003.1, 032. */
public record Ratio(int w, int h) {

    public static final Ratio WIDE = new Ratio(16, 9);
    /** Bannière d'accueil (planche BO-PC-Page-Recadrage). */
    public static final Ratio HERO = new Ratio(27, 20);
    /** Carte d'action et couverture d'actualité (planches de recadrage, SPEC 032). */
    public static final Ratio CARD = new Ratio(12, 7);

    public static final Ratio SQUARE = new Ratio(1, 1);

    public Ratio {
        if (w <= 0 || h <= 0) {
            throw new IllegalArgumentException("Format invalide : " + w + ":" + h);
        }
    }

    /** Hauteur exacte (non arrondie) d'une zone de cette largeur. */
    public double heightFor(int width) {
        return (double) width * h / w;
    }

    /** Vrai si {@code width × height} respecte ce format à un pixel près (arrondi). */
    public boolean matches(int width, int height) {
        return Math.abs(height - heightFor(width)) <= 1.0;
    }

    /** « 16:9 » */
    @Override
    public String toString() {
        return w + ":" + h;
    }
}
