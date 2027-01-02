package mr.cjd.site.clubimport;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashIntake;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.members.api.MemberIntake;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Chargement des classeurs contrôlés, en une seule transaction : tout ou rien (FR-002). */
@Service
class ClubDataImport {

    private final MemberIntake members;
    private final CashIntake cash;
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ClubDataImport(
            MemberIntake members, CashIntake cash, JdbcTemplate jdbc, ApplicationEventPublisher events, Clock clock) {
        this.members = members;
        this.cash = cash;
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
    }

    record Summary(int members, int operations, long balance) {}

    @Transactional
    public Summary load(ClubData data, UUID author) {
        keepValuesOutOfDatabaseLogs();
        requireEmptyBooks();
        var today = LocalDate.now(clock);
        var account = cash.openMasrviAccount(author);
        int operations = 0;

        var installments = new ArrayList<MemberIntake.Installments>();
        for (var line : data.members()) {
            var id = members.register(
                    new MemberIntake.NewMember(line.number(), line.name(), line.phone(), line.joinedOn()), author);
            installments.add(new MemberIntake.Installments(id, line.joinedOn(), line.installments()));
        }
        members.continueNumbers();

        // Par date, pour que les numéros d'opération suivent l'ordre des faits.
        for (var line : data.members().stream()
                .sorted(Comparator.comparing(ClubData.MemberLine::joinedOn).thenComparing(ClubData.MemberLine::number))
                .toList()) {
            // Libellé sans donnée personnelle, comme celui d'une cotisation.
            cash.membershipFee(
                    account,
                    new CashIntake.Entry(line.joinedOn(), line.membershipFee(), "Adhésion", null, false),
                    author);
            operations++;
        }
        for (var line : data.incomes()) {
            var entry = new CashIntake.Entry(line.date(), line.amount(), line.label(), line.donor(), line.anonymous());
            if (line.donation()) {
                cash.donation(account, entry, author);
            } else {
                cash.otherIncome(account, entry, author);
            }
            operations++;
        }
        for (var line : data.expenses()) {
            cash.expense(
                    account,
                    line.category(),
                    new CashIntake.Entry(line.date(), line.amount(), line.label(), line.payee(), false),
                    author);
            operations++;
        }
        operations += members.recordInstallments(installments, data.monthlyAmount(), account, today, author);

        long balance = cash.balance(account);
        if (balance != data.expectedBalance()) {
            throw new ImportRefusedException("Le solde chargé diffère des classeurs : rien n'a été enregistré.");
        }
        jdbc.update(
                "insert into club_data_import (id, imported_at, imported_by, member_count, operation_count)"
                        + " values (1, ?, ?, ?, ?)",
                Timestamp.from(clock.instant()),
                author,
                data.members().size(),
                operations);
        events.publishEvent(new ActivityPerformed(
                        author,
                        "club.data.imported",
                        "CLUB_DATA_IMPORT",
                        "1",
                        "Données du club reprises : " + data.members().size() + " membres, " + operations
                                + " opérations",
                        clock.instant())
                .withDetail(data.members().size() + " membres · " + operations + " opérations"));
        return new Summary(data.members().size(), operations, balance);
    }

    /** Second chargement, démonstration ou saisies déjà présentes : refus, sans rien modifier (FR-018, FR-019). */
    private void requireEmptyBooks() {
        if (exists("club_data_import")) {
            throw new ImportRefusedException(
                    "Données du club déjà chargées : remettez la recette à zéro pour les recharger.");
        }
        for (var table : new String[] {
            "member", "due_scale", "cash_account", "cash_transaction", "grant_funding", "transparency_report"
        }) {
            if (exists(table)) {
                throw new ImportRefusedException("La base contient déjà des membres, une caisse ou des rapports"
                        + " (démonstration ou saisies) : remettez-la à zéro, avec les seuls lots de démonstration du"
                        + " site, avant de charger.");
            }
        }
    }

    private boolean exists(String table) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select exists (select 1 from " + table + ")", Boolean.class));
    }

    /**
     * Une contrainte violée fait écrire la ligne fautive dans le journal de PostgreSQL. Le détail est coupé pour cette
     * transaction ; le réglage demande un super-utilisateur, ce qu'est le compte de la recette.
     */
    private void keepValuesOutOfDatabaseLogs() {
        jdbc.queryForList("select set_config('log_error_verbosity', 'terse', true)"
                + " where (select rolsuper from pg_roles where rolname = current_user)");
    }
}
