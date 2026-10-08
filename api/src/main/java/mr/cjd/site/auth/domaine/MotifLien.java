package mr.cjd.site.auth.domaine;

/** Raison pour laquelle un lien est demandé. */
public enum MotifLien {
    CONNEXION(TypeJeton.CONNEXION),
    REINITIALISATION(TypeJeton.REINITIALISATION);

    private final TypeJeton typeJeton;

    MotifLien(TypeJeton typeJeton) {
        this.typeJeton = typeJeton;
    }

    public TypeJeton typeJeton() {
        return typeJeton;
    }
}
