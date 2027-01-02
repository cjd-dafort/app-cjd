/**
 * Module de reprise : SPEC 038 — commande d'exploitation {@code import-club-data}, qui contrôle puis charge en recette les
 * classeurs tenus par le club. Aucun écran, aucune route ; aucune donnée du club dans le code. Dépend de
 * {@code members::api}, {@code cashbook::api}, {@code auth::api} et de {@code common}.
 */
@org.springframework.modulith.ApplicationModule(
        allowedDependencies = {"members :: api", "cashbook :: api", "auth :: api", "common"})
package mr.cjd.site.clubimport;
