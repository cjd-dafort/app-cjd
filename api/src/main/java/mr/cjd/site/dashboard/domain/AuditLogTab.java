package mr.cjd.site.dashboard.domain;

import java.util.List;

/** Onglet rapide du journal sur ordinateur (SPEC 030, FR-012) : des domaines regroupés, en plus des filtres. */
public enum AuditLogTab {
    ALL("Tout"),
    FINANCE("Finances", ActivityDomain.CASH, ActivityDomain.MEMBERS, ActivityDomain.CARDS, ActivityDomain.REPORTS),
    CONTENT("Contenu et messages", ActivityDomain.CONTENT, ActivityDomain.MESSAGES),
    ACCOUNTS("Comptes et connexions", ActivityDomain.USERS, ActivityDomain.LOGIN);

    private final String label;
    private final List<ActivityDomain> domains;

    AuditLogTab(String label, ActivityDomain... domains) {
        this.label = label;
        this.domains = List.of(domains);
    }

    public String label() {
        return label;
    }

    boolean contains(ActivityDomain domain) {
        return this == ALL || domains.contains(domain);
    }

    /** Codes d'action de l'onglet ; {@code null} : tous. */
    List<String> codes() {
        return this == ALL
                ? null
                : domains.stream()
                        .flatMap(d -> ActivityCatalog.codes(d).stream())
                        .toList();
    }
}
