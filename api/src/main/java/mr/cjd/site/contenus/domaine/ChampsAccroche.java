package mr.cjd.site.contenus.domaine;

/** Champs de texte de l'accroche et leur limite, en points de code (data-model.md, R-07). */
public enum ChampsAccroche {
    TITRE("titre", "Titre", 90),
    MOT_VALEUR("motValeur", "Mot mis en valeur", 90),
    INTRO("intro", "Texte d'introduction", 220),
    BOUTON1("bouton1", "Bouton principal", 24),
    BOUTON2("bouton2", "Bouton secondaire", 24);

    private final String nom;
    private final String libelle;
    private final int limite;

    ChampsAccroche(String nom, String libelle, int limite) {
        this.nom = nom;
        this.libelle = libelle;
        this.limite = limite;
    }

    /** Libellé du champ tel que l'écran d'administration le montre (pour les messages). */
    public String libelle() {
        return libelle;
    }

    /** Nom du champ dans l'API : {@code titre}, {@code motValeur}, {@code intro}, {@code bouton1}, {@code bouton2}. */
    public String nom() {
        return nom;
    }

    public int limite() {
        return limite;
    }

    /** « titre.fr », « motValeur.ar » : l'identifiant d'un champ d'erreur. */
    public String champ(String langue) {
        return nom + "." + langue;
    }
}
