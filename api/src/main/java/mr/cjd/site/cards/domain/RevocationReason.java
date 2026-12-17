package mr.cjd.site.cards.domain;

/** Motif de révocation (FR-008) : perdue ou volée, départ du club, erreur. */
public enum RevocationReason {
    LOST("Perdue ou volée"),
    LEFT_CLUB("Départ du club"),
    ERROR("Erreur");

    private final String label;

    RevocationReason(String label) {
        this.label = label;
    }

    /** Valeur reçue de l'API ; nulle si absente ou inconnue (la révocation refuse alors en 422). */
    public static RevocationReason parse(String value) {
        if (value == null) {
            return null;
        }
        for (var reason : values()) {
            if (reason.name().equals(value)) {
                return reason;
            }
        }
        return null;
    }

    public String label() {
        return label;
    }
}
