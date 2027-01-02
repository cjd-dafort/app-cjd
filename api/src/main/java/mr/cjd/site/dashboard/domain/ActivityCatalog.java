package mr.cjd.site.dashboard.domain;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import mr.cjd.site.common.SearchFold;

/**
 * Phrase française et domaine de chaque activité (SPEC 011.1, FR-003 et FR-009) : seule source pour l'écran, l'export et
 * la recherche. Tout nouveau code d'action s'ajoute ici ; {@code ActivityCatalogTests} échoue s'il manque.
 */
public final class ActivityCatalog {

    public record Entry(ActivityDomain domain, String phrase) {}

    /** Code absent du catalogue (module futur) : affiché, jamais masqué. */
    static final Entry UNKNOWN = new Entry(ActivityDomain.OTHER, "a effectué une action");

    private static final Map<String, Entry> ENTRIES = new LinkedHashMap<>();

    static {
        add(ActivityDomain.CONTENT, "action.created", "a créé une action");
        add(ActivityDomain.CONTENT, "action.saved", "a modifié une action");
        add(ActivityDomain.CONTENT, "action.published", "a publié une action");
        add(ActivityDomain.CONTENT, "action.unpublished", "a dépublié une action");
        add(ActivityDomain.CONTENT, "action.restored", "a restauré une version d’une action");
        add(ActivityDomain.CONTENT, "action.reordered", "a réordonné les actions");
        add(ActivityDomain.CONTENT, "action.featured", "a mis une action à la une");
        add(ActivityDomain.CONTENT, "action.unfeatured", "a retiré une action de la une");
        add(ActivityDomain.CONTENT, "action.deleted", "a supprimé une action");
        add(ActivityDomain.CONTENT, "actions.exported", "a exporté les actions");
        add(ActivityDomain.CONTENT, "news.created", "a créé une actualité");
        add(ActivityDomain.CONTENT, "news.saved", "a modifié une actualité");
        add(ActivityDomain.CONTENT, "news.published", "a publié une actualité");
        add(ActivityDomain.CONTENT, "news.unpublished", "a dépublié une actualité");
        add(ActivityDomain.CONTENT, "news.scheduled", "a programmé une actualité");
        add(ActivityDomain.CONTENT, "news.unscheduled", "a annulé la programmation d’une actualité");
        add(ActivityDomain.CONTENT, "news.draft-discarded", "a abandonné les modifications d’une actualité");
        add(ActivityDomain.CONTENT, "news.deleted", "a supprimé une actualité");
        add(ActivityDomain.CONTENT, "news.exported", "a exporté les actualités");
        add(ActivityDomain.CONTENT, "hero.saved", "a modifié l’accroche");
        add(ActivityDomain.CONTENT, "hero.published", "a publié l’accroche");
        add(ActivityDomain.CONTENT, "findings.saved", "a modifié le constat");
        add(ActivityDomain.CONTENT, "findings.published", "a publié le constat");
        add(ActivityDomain.CONTENT, "about.edited", "a modifié « Qui sommes-nous »");
        add(ActivityDomain.CONTENT, "board-member.created", "a ajouté un membre du bureau");
        add(ActivityDomain.CONTENT, "board-member.edited", "a modifié un membre du bureau");
        add(ActivityDomain.CONTENT, "board-member.status", "a changé le statut d’un membre du bureau");
        add(ActivityDomain.CONTENT, "board-member.registry-link", "a changé le lien au registre d’un membre du bureau");
        add(ActivityDomain.CONTENT, "board-member.reordered", "a réordonné le bureau");
        add(ActivityDomain.CONTENT, "board.exported", "a exporté le bureau");
        add(ActivityDomain.CONTENT, "partners.exported", "a exporté les partenaires");
        add(ActivityDomain.CONTENT, "board-member.deleted", "a retiré un membre du bureau");
        add(ActivityDomain.CONTENT, "partner.created", "a ajouté un partenaire");
        add(ActivityDomain.CONTENT, "partner.edited", "a modifié un partenaire");
        add(ActivityDomain.CONTENT, "partner.reordered", "a réordonné les partenaires");
        add(ActivityDomain.CONTENT, "partner.deleted", "a supprimé un partenaire");
        add(ActivityDomain.CONTENT, "audience.edited", "a modifié un public « Devenir partenaire »");
        add(ActivityDomain.CONTENT, "audience.reordered", "a réordonné les textes « Devenir partenaire »");
        add(ActivityDomain.CONTENT, "audiences.exported", "a exporté les textes « Devenir partenaire »");
        add(ActivityDomain.CONTENT, "media.uploaded", "a ajouté un média");
        add(ActivityDomain.CONTENT, "media.cropped", "a recadré un média");
        add(ActivityDomain.CONTENT, "media.described", "a décrit un média");
        add(ActivityDomain.CONTENT, "media.deleted", "a supprimé un média");
        add(ActivityDomain.CONTENT, "media.cleaned", "a nettoyé les médias inutilisés");

        add(ActivityDomain.MESSAGES, "message.handled", "a traité un message");
        add(ActivityDomain.MESSAGES, "message.unhandled", "a rouvert un message");
        add(ActivityDomain.MESSAGES, "message.note", "a modifié la note d’un message");
        add(ActivityDomain.MESSAGES, "message.deleted", "a supprimé un message");
        add(ActivityDomain.MESSAGES, "message.restored", "a restauré un message");
        add(ActivityDomain.MESSAGES, "messages.exported", "a exporté les messages");
        add(ActivityDomain.MESSAGES, "messages.purged", "a purgé les anciens messages");

        add(ActivityDomain.CASH, "cash.transaction.created", "a saisi une opération");
        add(ActivityDomain.CASH, "cash.transaction.updated", "a modifié une opération");
        add(ActivityDomain.CASH, "cash.transaction.date_confirmed", "a confirmé la date d’un versement");
        add(ActivityDomain.CASH, "cash.transaction.receipt_added", "a joint un justificatif");
        add(ActivityDomain.CASH, "cash.transaction.validated", "a validé une opération");
        add(ActivityDomain.CASH, "cash.transaction.validation_undone", "a annulé une validation");
        add(ActivityDomain.CASH, "cash.transaction.rejected", "a refusé une opération");
        add(ActivityDomain.CASH, "cash.transaction.cancelled", "a annulé une opération");
        add(ActivityDomain.CASH, "cash.transaction.allocated", "a rattaché une opération à une subvention");
        add(ActivityDomain.CASH, "cash.account.created", "a créé un compte de caisse");
        add(ActivityDomain.CASH, "cash.account.updated", "a modifié un compte de caisse");
        add(ActivityDomain.CASH, "cash.account.activated", "a réactivé un compte de caisse");
        add(ActivityDomain.CASH, "cash.account.deactivated", "a désactivé un compte de caisse");
        add(ActivityDomain.CASH, "cash.account.deleted", "a supprimé un compte de caisse");
        add(ActivityDomain.CASH, "cash.category.created", "a créé une catégorie");
        add(ActivityDomain.CASH, "cash.category.updated", "a modifié une catégorie");
        add(ActivityDomain.CASH, "cash.category.deleted", "a supprimé une catégorie");
        add(ActivityDomain.CASH, "cash.count.recorded", "a enregistré un contrôle de caisse");
        add(ActivityDomain.CASH, "cash.month.closed", "a clôturé un mois de caisse");
        add(ActivityDomain.CASH, "cash.export", "a exporté la caisse");

        add(ActivityDomain.MEMBERS, "member.created", "a ajouté un membre");
        add(ActivityDomain.MEMBERS, "member.updated", "a modifié une fiche de membre");
        add(ActivityDomain.MEMBERS, "member.category.updated", "a changé la catégorie d’un membre");
        add(ActivityDomain.MEMBERS, "member.language.updated", "a changé la langue d’un membre");
        add(ActivityDomain.MEMBERS, "member.former", "a passé un membre en « Ancien »");
        add(ActivityDomain.MEMBERS, "member.reactivated", "a réactivé un membre");
        add(ActivityDomain.MEMBERS, "member.photo.updated", "a changé la photo d’un membre");
        add(ActivityDomain.MEMBERS, "member.photo.removed", "a retiré la photo d’un membre");
        add(ActivityDomain.MEMBERS, "member.photo.restored", "a annulé un changement de photo");
        add(ActivityDomain.MEMBERS, "member.exemption.set", "a exempté un membre");
        add(ActivityDomain.MEMBERS, "member.exemption.updated", "a modifié le motif d’une exemption");
        add(ActivityDomain.MEMBERS, "member.exemption.cancelled", "a annulé une exemption posée par erreur");
        add(ActivityDomain.MEMBERS, "member.exemption.removed", "a retiré une exemption");
        add(ActivityDomain.MEMBERS, "member.exported", "a exporté les données d’un membre");
        add(ActivityDomain.MEMBERS, "member.registry.exported", "a exporté le registre des membres");
        add(ActivityDomain.MEMBERS, "member.anonymized", "a anonymisé un membre");
        add(ActivityDomain.MEMBERS, "member.deleted", "a supprimé un membre");
        add(ActivityDomain.MEMBERS, "due.payment.recorded", "a enregistré un paiement de cotisation");
        add(ActivityDomain.MEMBERS, "due.payment.cancelled", "a annulé un paiement de cotisation");
        add(ActivityDomain.MEMBERS, "due.exception.set", "a fixé une cotisation particulière");
        add(ActivityDomain.MEMBERS, "due.exception.cleared", "a rétabli le barème d’un membre");
        add(ActivityDomain.MEMBERS, "due.reminder.recorded", "a relancé un membre sur WhatsApp");
        add(ActivityDomain.MEMBERS, "due.scale.updated", "a modifié le barème");
        add(ActivityDomain.MEMBERS, "due.scale.corrected", "a corrigé le barème");
        add(ActivityDomain.MEMBERS, "due.export", "a exporté les cotisations");
        add(ActivityDomain.MEMBERS, "club.data.imported", "a repris les données du club");

        add(ActivityDomain.CARDS, "card.issued", "a émis une carte");
        add(ActivityDomain.CARDS, "card.reissued", "a réémis une carte");
        add(ActivityDomain.CARDS, "card.issue.undone", "a annulé la génération d’une carte");
        add(ActivityDomain.CARDS, "card.revoked", "a révoqué une carte");
        add(ActivityDomain.CARDS, "card.sheet.printed", "a imprimé des cartes");
        add(ActivityDomain.CARDS, "card.export", "a exporté les cartes");

        add(ActivityDomain.REPORTS, "report.exported", "a exporté un rapport");
        add(ActivityDomain.REPORTS, "grant.created", "a créé une subvention");
        add(ActivityDomain.REPORTS, "grant.updated", "a modifié une subvention");
        add(ActivityDomain.REPORTS, "grant.closed", "a clôturé une subvention");
        add(ActivityDomain.REPORTS, "grant.reopened", "a rouvert une subvention");
        add(ActivityDomain.REPORTS, "grant.agreement.attached", "a joint une convention");
        add(ActivityDomain.REPORTS, "grant.deleted", "a supprimé une subvention");
        add(ActivityDomain.REPORTS, "transparency.saved", "a modifié la synthèse de transparence");
        add(ActivityDomain.REPORTS, "transparency.published", "a publié la synthèse de transparence");
        add(ActivityDomain.REPORTS, "transparency.unpublished", "a dépublié la synthèse de transparence");
        add(ActivityDomain.REPORTS, "audit-log.exported", "a exporté le journal d’activité");

        add(ActivityDomain.USERS, "INVITATION", "a invité");
        add(ActivityDomain.USERS, "INVITATION_RESENT", "a renvoyé une invitation");
        add(ActivityDomain.USERS, "ROLE_CHANGED", "a changé un rôle");
        add(ActivityDomain.USERS, "ACCOUNT_DISABLED", "a désactivé un compte");
        add(ActivityDomain.USERS, "ACCOUNT_REACTIVATED", "a réactivé un compte");
        add(ActivityDomain.USERS, "ACCOUNT_RENAMED", "a modifié son nom");
        add(ActivityDomain.USERS, "SESSIONS_REVOKED", "a fermé des sessions");
        add(ActivityDomain.USERS, "users.exported", "a exporté les comptes");
        add(ActivityDomain.USERS, "roles.exported", "a exporté les rôles et permissions");

        add(ActivityDomain.SETTINGS, "SETTING_UPDATED", "a modifié un paramètre");

        add(ActivityDomain.LOGIN, "LOGIN", "s’est connecté");
        add(ActivityDomain.LOGIN, "PASSWORD_CHANGED", "a changé un mot de passe");
    }

    private ActivityCatalog() {}

    private static void add(ActivityDomain domain, String code, String phrase) {
        if (ENTRIES.put(code, new Entry(domain, phrase)) != null) {
            throw new IllegalStateException("Code d'activité en double : " + code);
        }
    }

    public static Entry of(String code) {
        return ENTRIES.getOrDefault(code, UNKNOWN);
    }

    public static List<String> codes() {
        return List.copyOf(ENTRIES.keySet());
    }

    /** Codes d'un domaine ; vide pour {@link ActivityDomain#OTHER}, qui réunit les codes absents du catalogue. */
    public static List<String> codes(ActivityDomain domain) {
        return ENTRIES.entrySet().stream()
                .filter(e -> e.getValue().domain() == domain)
                .map(Map.Entry::getKey)
                .toList();
    }

    /** Codes dont la phrase, repliée par {@link SearchFold}, satisfait la condition. */
    public static List<String> codesWithPhrase(Predicate<String> foldedPhrase) {
        return ENTRIES.entrySet().stream()
                .filter(e -> foldedPhrase.test(SearchFold.fold(e.getValue().phrase())))
                .map(Map.Entry::getKey)
                .toList();
    }
}
