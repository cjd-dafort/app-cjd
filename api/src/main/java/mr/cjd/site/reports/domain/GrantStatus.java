package mr.cjd.site.reports.domain;

/**
 * Statut d'une subvention, choisi par le trésorier : accordée (promise, pas encore démarrée), en cours ou clôturée
 * (aucun nouveau rattachement). Toutes les transitions sont permises.
 */
public enum GrantStatus {
    GRANTED("Accordée"),
    ONGOING("En cours"),
    CLOSED("Clôturée");

    private final String label;

    GrantStatus(String label) {
        this.label = label;
    }

    /** Libellé français, tel qu'il s'affiche au backoffice et dans le rapport. */
    public String label() {
        return label;
    }
}
