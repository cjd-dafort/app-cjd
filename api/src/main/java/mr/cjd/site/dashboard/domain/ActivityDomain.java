package mr.cjd.site.dashboard.domain;

/** Domaine d'une activité (SPEC 011.1, FR-009) : déduit du code d'action par {@link ActivityCatalog}, jamais stocké. */
public enum ActivityDomain {
    CONTENT("Contenu"),
    MESSAGES("Messages"),
    CASH("Caisse"),
    MEMBERS("Membres"),
    CARDS("Cartes"),
    REPORTS("Rapports"),
    USERS("Utilisateurs"),
    SETTINGS("Paramètres"),
    LOGIN("Connexion"),
    OTHER("Autre");

    private final String label;

    ActivityDomain(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
