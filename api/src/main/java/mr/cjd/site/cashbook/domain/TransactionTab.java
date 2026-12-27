package mr.cjd.site.cashbook.domain;

/** Onglet rapide de la liste des opérations (SPEC 011.2) : s'ajoute aux filtres, ne les remplace pas. */
public enum TransactionTab {
    ALL("Toutes"),
    PENDING("À valider"),
    INCOME("Recettes"),
    EXPENSE("Dépenses"),
    TRANSFER("Transferts");

    private final String label;

    TransactionTab(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
