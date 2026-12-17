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

    public String label() {
        return label;
    }
}
