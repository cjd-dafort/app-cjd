package mr.cjd.site.cards.domain;

/**
 * Coordonnées du club imprimées sur la carte, lues dans les paramètres ; une valeur absente vaut {@link #MISSING}
 * (constitution, principe V). {@code logo} est un PNG ou {@code null}.
 */
public record ClubIdentity(String nameFr, String nameAr, String receipt, String phone, String siteDomain, byte[] logo) {

    public static final String MISSING = "[À CONFIRMER]";
}
