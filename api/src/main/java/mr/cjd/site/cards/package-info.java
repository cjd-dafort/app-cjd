/**
 * Module cartes : SPEC 021 — cartes de membre vérifiables (génération, PDF, image, planche A4, réémission, révocation)
 * et vérification publique par QR code. Lit les membres par {@code members::api} et les coordonnées du club par
 * {@code settings::api} ; aucune donnée de contact du membre n'y entre.
 */
@org.springframework.modulith.ApplicationModule(
        allowedDependencies = {"members :: api", "settings :: api", "auth :: api", "common"})
package mr.cjd.site.cards;
