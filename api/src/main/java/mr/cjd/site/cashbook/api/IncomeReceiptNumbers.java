package mr.cjd.site.cashbook.api;

/**
 * Série continue des reçus de recette, par exercice de la date du paiement (SPEC 022, R-07) : cotisations aujourd'hui,
 * dons plus tard (SPEC 013, US7). Un numéro n'est jamais réutilisé, et un échec ne laisse pas de trou.
 */
public interface IncomeReceiptNumbers {

    /** Numéro suivant de l'exercice, à partir de 1. Une transaction est obligatoire : le numéro vit ou meurt avec elle. */
    int next(int fiscalYear);
}
