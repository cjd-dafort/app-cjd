package mr.cjd.site.cards.domain;

import mr.cjd.site.common.Language;

/**
 * Textes du message WhatsApp qui accompagne l'image de la carte (SPEC 021, FR-015). La maquette n'en donne pas le
 * libellé : formulation sobre, [À CONFIRMER] par le bureau. Jamais de montant ni de statut de cotisation.
 */
final class ShareMessages {

    private ShareMessages() {}

    static String text(Language language, String name, String club, String fiscalYear, String url) {
        if (language == Language.AR) {
            // L'exercice et le lien restent de gauche à droite dans un texte arabe (marques d'isolement).
            return "مرحبا " + name + "، هذه بطاقة عضويتك في " + club + " للسنة ⁦" + fiscalYear + "⁩.\n"
                    + "يمكن التحقق منها عبر هذا الرابط: " + url;
        }
        return "Bonjour " + name + ", voici votre carte de membre du " + club + " pour l’exercice " + fiscalYear
                + ".\nElle peut être vérifiée à cette adresse : " + url;
    }
}
