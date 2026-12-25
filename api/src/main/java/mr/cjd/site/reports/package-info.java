/**
 * Module rapports : SPEC 015 — bilan d'exercice, subventions et rattachement des opérations, rapport bailleur, état des
 * cotisations, synthèse publique de transparence. Lit la caisse et les cotisations par leurs interfaces publiques
 * ({@code cashbook::api}, {@code members::api}) sans jamais modifier une opération (ADR-0007).
 */
@org.springframework.modulith.ApplicationModule(
        allowedDependencies = {
            "cashbook :: api",
            "members :: api",
            "content :: api",
            "team :: api",
            "media :: api",
            "auth :: api",
            "settings :: api",
            "publicsite",
            "common"
        })
package mr.cjd.site.reports;
