package mr.cjd.site.content.api;

import java.util.List;

/**
 * « Qui sommes-nous » tel que le site l'affiche (contrat : contracts/about-api.yaml). Un champ vide dans la langue
 * demandée vaut {@code null} (le site met un repère ou masque l'élément) ; {@code missions} ne contient que les libellés
 * renseignés dans cette langue.
 */
public record AboutDisplay(
        String title, String presentation, String vision, String actionArea, List<String> missions) {}
