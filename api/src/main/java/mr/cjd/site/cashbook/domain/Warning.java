package mr.cjd.site.cashbook.domain;

/** Avertissement qui n'empêche pas l'enregistrement mais demande une confirmation (research R-07). */
public enum Warning {
    DUPLICATE("Une opération identique (date, montant, compte, libellé) existe déjà. Enregistrer quand même ?"),
    NEGATIVE_BALANCE("Le solde du compte deviendra négatif. Continuer ?");

    private final String message;

    Warning(String message) {
        this.message = message;
    }

    public String message() {
        return message;
    }
}
