package mr.cjd.site.auth.domain;

/** Rôles du backoffice (FR-005). */
public enum Role {
    ADMIN("Administrateur"),
    EDITOR("Éditeur"),
    TREASURER("Trésorier");

    private final String label;

    Role(String label) {
        this.label = label;
    }

    /** Nom français, tel qu'affiché au journal d'activité. */
    public String label() {
        return label;
    }
}
