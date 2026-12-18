/**
 * Module membres : SPEC 014 — registre des membres, barème, cotisations et paiements (chaque paiement crée une recette
 * dans la caisse, FR-004). Dépend de {@code cashbook::api}, {@code auth::api}, {@code media::api} (photo du membre, SPEC 021) et de
 * {@code common}.
 */
@org.springframework.modulith.ApplicationModule(
        allowedDependencies = {"cashbook :: api", "auth :: api", "media :: api", "common"})
package mr.cjd.site.members;
