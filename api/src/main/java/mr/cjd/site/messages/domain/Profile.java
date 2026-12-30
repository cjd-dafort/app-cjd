package mr.cjd.site.messages.domain;

/** « Vous êtes » : les six profils proposés par le formulaire. */
public enum Profile {
    PARENT_OR_STUDENT("Parent ou élève"),
    FUTURE_VOLUNTEER("Futur bénévole"),
    DONOR("Donateur"),
    NGO_OR_FUNDER("ONG ou bailleur"),
    COMPANY("Entreprise"),
    PUBLIC_INSTITUTION("Institution publique");

    private final String label;

    Profile(String label) {
        this.label = label;
    }

    /** Libellé court du backoffice (tableau, recherche, exports). */
    public String label() {
        return label;
    }
}
