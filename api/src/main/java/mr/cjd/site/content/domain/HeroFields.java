package mr.cjd.site.content.domain;

/** Champs de texte de l'accroche et leur limite, en points de code (data-model.md, R-07). */
public enum HeroFields {
    TITLE("title", "Titre", 90),
    HIGHLIGHTED_WORD("highlightedWord", "Mot mis en valeur", 90),
    INTRO("intro", "Texte d'introduction", 220),
    BUTTON1("button1", "Bouton principal", 24),
    BUTTON2("button2", "Bouton secondaire", 24);

    private final String apiName;
    private final String label;
    private final int limit;

    HeroFields(String apiName, String label, int limit) {
        this.apiName = apiName;
        this.label = label;
        this.limit = limit;
    }

    /** Libellé du champ tel que l'écran d'administration le montre (pour les messages). */
    public String label() {
        return label;
    }

    /** Nom du champ dans l'API : {@code title}, {@code highlightedWord}, {@code intro}, {@code button1}, {@code button2}. */
    public String apiName() {
        return apiName;
    }

    public int limit() {
        return limit;
    }

    /** « titre.fr », « motValeur.ar » : l'identifiant d'un champ d'erreur. */
    public String field(String language) {
        return apiName + "." + language;
    }
}
