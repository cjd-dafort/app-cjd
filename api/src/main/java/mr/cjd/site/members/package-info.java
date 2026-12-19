/**
 * Module membres : SPEC 014 — registre des membres, barème, cotisations et paiements (chaque paiement crée une recette
 * dans la caisse, FR-004). Dépend de {@code cashbook::api}, {@code settings::api} (nom et logo du club sur le reçu, SPEC 022),
 * {@code auth::api}, {@code media::api} (photo du membre, SPEC 021) et de
 * {@code common}.
 */
@org.springframework.modulith.ApplicationModule(
        allowedDependencies = {"cashbook :: api", "settings :: api", "auth :: api", "media :: api", "common"})
package mr.cjd.site.members;
