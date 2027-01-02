package mr.cjd.site.clubimport;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import mr.cjd.site.clubimport.ClubData.ExpenseLine;
import mr.cjd.site.clubimport.ClubData.IncomeLine;
import mr.cjd.site.clubimport.ClubData.MemberLine;
import mr.cjd.site.clubimport.ImportReport.Anomaly;
import mr.cjd.site.clubimport.ImportReport.Totals;
import mr.cjd.site.clubimport.WorkbookReader.Line;
import mr.cjd.site.clubimport.WorkbookReader.Table;
import mr.cjd.site.common.PhoneNumbers;

/** Contrôle les quatre classeurs et les décisions du bureau (US3), sans toucher à la base. */
final class WorkbookCheck {

    /** Repère d'une donnée que le club doit encore donner (FR-006). */
    static final String TO_CONFIRM = "[À CONFIRMER]";

    private static final Pattern MEMBER_ID = Pattern.compile("[A-Za-z]*0*([1-9][0-9]{0,5})");
    /** Un moyen de paiement seul, avec au plus un numéro : « Masrvi », « via Bankily », « Compte Masrvi 12 ». */
    private static final Pattern ACCOUNT_NAME = Pattern.compile(
            "(via|par|sur|en|le|la|compte|numero|n|[0-9])*(masrvi|bankily|sedad|bimbank|caisse|especes|banque)[0-9]*");

    private static final LocalDate OLDEST = LocalDate.of(2000, 9, 1);

    private final Decisions decisions;
    private final Set<String> expenseCategories;
    private final LocalDate today;
    private final List<Anomaly> anomalies = new ArrayList<>();
    private final Map<Workbook, Totals> totals = new EnumMap<>(Workbook.class);
    private final Set<Decisions.Key> excluded = new HashSet<>();

    private WorkbookCheck(Decisions decisions, Set<String> expenseCategories, LocalDate today) {
        this.decisions = decisions;
        this.expenseCategories = expenseCategories;
        this.today = today;
    }

    /** {@code data} est nul quand une anomalie bloque le chargement. */
    record Result(ImportReport report, ClubData data) {}

    static Result check(Path folder, Set<String> expenseCategories, LocalDate today) {
        return new WorkbookCheck(Decisions.read(folder), expenseCategories, today).run(folder);
    }

    private Result run(Path folder) {
        var tables = new EnumMap<Workbook, Table>(Workbook.class);
        for (var workbook : Workbook.values()) {
            tables.put(workbook, WorkbookReader.read(folder, workbook));
        }
        requireKnownLines(tables);
        var members = members(tables.get(Workbook.MEMBERS), tables.get(Workbook.DUES));
        var incomes = incomes(tables.get(Workbook.INCOMES));
        var expenses = expenses(tables.get(Workbook.EXPENSES));
        var order = Comparator.comparing(Anomaly::workbook)
                .thenComparingInt(Anomaly::line)
                .thenComparing(Anomaly::code);
        var excludedKeys = excluded.stream()
                .sorted(Comparator.comparing(Decisions.Key::workbook).thenComparingInt(Decisions.Key::line))
                .toList();
        var report = new ImportReport(anomalies.stream().sorted(order).toList(), excludedKeys, totals);
        return new Result(
                report, report.blocked() ? null : new ClubData(decisions.monthlyAmount(), members, incomes, expenses));
    }

    /** Une décision sur une ligne qui n'existe pas est une faute de frappe : elle ne doit pas passer inaperçue. */
    private void requireKnownLines(Map<Workbook, Table> tables) {
        var keys = new ArrayList<Decisions.Key>(decisions.kept());
        keys.addAll(decisions.excluded());
        decisions.categories().keySet().forEach(line -> keys.add(new Decisions.Key(Workbook.EXPENSES, line)));
        for (var key : keys) {
            var table = tables.get(key.workbook());
            boolean known = table.lines().stream().anyMatch(l -> l.number() == key.line())
                    || (totalLine(table) == key.line() && decisions.keeps(key.workbook(), key.line()));
            if (!known) {
                throw new ImportUsageException(
                        "decisions.csv : ligne inconnue " + key.workbook().fileName + ":" + key.line());
            }
        }
    }

    // ------------------------------------------------------------------ membres et versements

    private record Dues(Line line, String name, LocalDate joinedOn, Map<Integer, Long> byYear, long extra) {}

    private List<MemberLine> members(Table table, Table duesTable) {
        var dues = dues(duesTable);
        int id = table.column("ID Membre");
        int name = table.column("Nom & Prénom");
        int phone = table.column("Téléphone");
        int joined = table.column("Date d'adhésion");
        int fee = table.column("Montant d'adhésion");
        var members = new ArrayList<MemberLine>();
        var seen = new HashSet<Integer>();
        long sum = 0;
        for (var line : table.lines()) {
            var number = memberNumber(table, line, id, seen);
            var fullName = line.text(name);
            if (fullName == null || fullName.length() > 120) {
                add(table, line, AnomalyCode.INVALID_NAME);
            }
            var joinedOn = date(table, line, joined);
            var amount = positive(table, line, fee);
            sum += amount == null ? 0 : amount;
            var normalizedPhone = phone(table, line, phone);
            var paid = number == null ? null : dues.remove(number);
            if (number != null && paid == null) {
                add(table, line, AnomalyCode.UNKNOWN_MEMBER);
            }
            if (number == null || paid == null || joinedOn == null || amount == null || fullName == null) {
                continue;
            }
            members.add(new MemberLine(
                    number,
                    fullName,
                    normalizedPhone,
                    joinedOn,
                    amount,
                    installments(duesTable, paid, fullName, joinedOn)));
        }
        dues.values().forEach(left -> add(duesTable, left.line(), AnomalyCode.UNKNOWN_MEMBER));
        total(table, fee, sum, table.lines().size(), sum);
        return members;
    }

    private Map<Integer, Dues> dues(Table table) {
        int id = table.column("ID Adhésion");
        int name = table.column("Nom & Prénom");
        int joined = table.column("Date d'adhésion");
        var years = table.yearColumns();
        int extra = table.column("Nouveaux versements");
        int totalPaid = table.column("Total versé");
        var dues = new HashMap<Integer, Dues>();
        var seen = new HashSet<Integer>();
        long sum = 0;
        if (decisions.monthlyAmount() == null) {
            anomalies.add(new Anomaly(table.workbook(), 1, AnomalyCode.MONTHLY_AMOUNT_MISSING, false));
        }
        for (var line : table.lines()) {
            var number = memberNumber(table, line, id, seen);
            var byYear = new java.util.TreeMap<Integer, Long>();
            boolean valid = true;
            long lineSum = 0;
            for (var year : years.entrySet()) {
                var amount = amountOrZero(line, year.getValue());
                valid &= amount != null;
                byYear.put(year.getKey(), amount == null ? 0 : amount);
                lineSum += amount == null ? 0 : amount;
            }
            var more = amountOrZero(line, extra);
            valid &= more != null;
            lineSum += more == null ? 0 : more;
            if (!valid) {
                add(table, line, AnomalyCode.INVALID_AMOUNT);
            } else if (!Long.valueOf(lineSum).equals(line.amount(totalPaid))) {
                add(table, line, AnomalyCode.TOTAL_MISMATCH);
            }
            sum += lineSum;
            if (number != null) {
                dues.put(number, new Dues(line, line.text(name), line.date(joined), byYear, more == null ? 0 : more));
            }
        }
        total(table, totalPaid, sum, table.lines().size(), sum);
        return dues;
    }

    /** Rapproche les deux classeurs pour un membre et ordonne ses versements (R-04). */
    private List<Long> installments(Table table, Dues dues, String fullName, LocalDate joinedOn) {
        if (!fullName.equals(dues.name())) {
            add(table, dues.line(), AnomalyCode.NAME_MISMATCH);
        }
        if (!joinedOn.equals(dues.joinedOn())) {
            add(table, dues.line(), AnomalyCode.INVALID_DATE);
        }
        if (dues.byYear().entrySet().stream().anyMatch(e -> e.getValue() > 0 && e.getKey() < joinedOn.getYear())) {
            add(table, dues.line(), AnomalyCode.PAID_BEFORE_JOINING);
        }
        var amounts = new ArrayList<>(dues.byYear().values());
        amounts.add(dues.extra());
        amounts.removeIf(a -> a == 0);
        var monthly = decisions.monthlyAmount();
        if (monthly != null && amounts.stream().anyMatch(a -> a % monthly != 0)) {
            add(table, dues.line(), AnomalyCode.NOT_MULTIPLE);
        }
        return List.copyOf(amounts);
    }

    private Integer memberNumber(Table table, Line line, int column, Set<Integer> seen) {
        var text = line.text(column);
        var matcher = MEMBER_ID.matcher(text == null ? "" : text);
        if (!matcher.matches()) {
            add(table, line, AnomalyCode.UNKNOWN_MEMBER);
            return null;
        }
        var number = Integer.valueOf(matcher.group(1));
        if (!seen.add(number)) {
            add(table, line, AnomalyCode.DUPLICATE_ID);
            return null;
        }
        return number;
    }

    private String phone(Table table, Line line, int column) {
        var text = line.text(column);
        if (text == null) {
            add(table, line, AnomalyCode.PHONE_MISSING);
            return null;
        }
        // « (+222) 2 … » : les parenthèses entourent l'indicatif.
        var result = PhoneNumbers.anyCountry(text.replaceAll("[()]", ""));
        if (result.isError()) {
            add(table, line, AnomalyCode.INVALID_PHONE);
            return null;
        }
        return result.value();
    }

    // ------------------------------------------------------------------ entrées et sorties

    private List<IncomeLine> incomes(Table table) {
        int date = table.column("Date");
        int source = table.column("Source");
        int type = table.column("Type");
        int amount = table.column("Montant");
        int note = table.column("Observation");
        var incomes = new ArrayList<IncomeLine>();
        long sum = 0;
        for (var line : table.lines()) {
            if (skip(table, line)) {
                sum += orZero(line.amount(amount));
                continue;
            }
            var day = date(table, line, date);
            var value = positive(table, line, amount);
            sum += orZero(value);
            var kind = WorkbookReader.key(orEmpty(line.text(type)));
            var about = WorkbookReader.key(orEmpty(line.text(note)));
            boolean donation = kind.startsWith("don");
            var donor = line.text(source);
            boolean anonymous = donation
                    && (about.contains("anonym")
                            || WorkbookReader.key(orEmpty(donor)).contains("anonym"));
            if (kind.contains("cotis") || about.contains("cotis")) {
                add(table, line, AnomalyCode.POSSIBLE_DOUBLE_COUNT);
            }
            if (donation && !anonymous && donor == null) {
                add(table, line, AnomalyCode.DONOR_MISSING);
                donor = TO_CONFIRM;
            }
            if (day != null && value != null) {
                // L'observation d'un don anonyme peut nommer le donateur : elle n'est pas reprise.
                var label = anonymous
                        ? "Don anonyme"
                        : firstNonNull(line.text(note), line.text(type), donation ? "Don" : "Recette");
                incomes.add(new IncomeLine(day, value, label, anonymous ? null : donor, donation, anonymous));
            }
        }
        total(table, amount, sum, incomes.size(), sum(incomes.stream().map(IncomeLine::amount)));
        return incomes;
    }

    private List<ExpenseLine> expenses(Table table) {
        int date = table.column("Date");
        int reason = table.column("Motif");
        int amount = table.column("Montant");
        int payee = table.column("Payé à");
        var expenses = new ArrayList<ExpenseLine>();
        long sum = 0;
        for (var line : table.lines()) {
            if (skip(table, line)) {
                sum += orZero(line.amount(amount));
                continue;
            }
            var day = date(table, line, date);
            var value = positive(table, line, amount);
            sum += orZero(value);
            var category = decisions.categories().get(line.number());
            if (category == null || !expenseCategories.contains(category)) {
                add(table, line, AnomalyCode.CATEGORY_MISSING);
            }
            var paidTo = line.text(payee);
            if (paidTo != null
                    && ACCOUNT_NAME.matcher(WorkbookReader.key(paidTo)).matches()) {
                // Le compte utilisé, pas le bénéficiaire : il reste à préciser.
                add(table, line, AnomalyCode.PAYEE_IS_ACCOUNT);
                paidTo = null;
            }
            add(table, line, AnomalyCode.NO_RECEIPT);
            if (day != null && value != null) {
                expenses.add(new ExpenseLine(
                        day,
                        value,
                        firstNonNull(line.text(reason), "Dépense"),
                        paidTo == null ? TO_CONFIRM : paidTo,
                        category));
            }
        }
        total(table, amount, sum, expenses.size(), sum(expenses.stream().map(ExpenseLine::amount)));
        return expenses;
    }

    private boolean skip(Table table, Line line) {
        if (!decisions.excludes(table.workbook(), line.number())) {
            return false;
        }
        excluded.add(new Decisions.Key(table.workbook(), line.number()));
        return true;
    }

    // ------------------------------------------------------------------ valeurs

    private LocalDate date(Table table, Line line, int column) {
        var date = line.date(column);
        if (date == null || date.isAfter(today) || date.isBefore(OLDEST)) {
            add(table, line, AnomalyCode.INVALID_DATE);
            return null;
        }
        return date;
    }

    private Long positive(Table table, Line line, int column) {
        var amount = line.amount(column);
        if (amount == null || amount == 0) {
            add(table, line, AnomalyCode.INVALID_AMOUNT);
            return null;
        }
        return amount;
    }

    private static Long amountOrZero(Line line, int column) {
        return line.blank(column) ? Long.valueOf(0) : line.amount(column);
    }

    private void total(Table table, int column, long computed, int loaded, long loadedAmount) {
        var written = table.total() == null ? null : table.total().amount(column);
        if (written == null || written != computed) {
            add(table.workbook(), totalLine(table), AnomalyCode.TOTAL_MISMATCH);
        }
        totals.put(table.workbook(), new Totals(table.lines().size(), loaded, computed, loadedAmount, written));
    }

    /** Ligne « Total », ou celle où elle devrait être. */
    private static int totalLine(Table table) {
        if (table.total() != null) {
            return table.total().number();
        }
        return table.lines().isEmpty() ? 2 : table.lines().getLast().number() + 1;
    }

    private void add(Table table, Line line, AnomalyCode code) {
        add(table.workbook(), line.number(), code);
    }

    private void add(Workbook workbook, int line, AnomalyCode code) {
        anomalies.add(new Anomaly(workbook, line, code, code.keepable && decisions.keeps(workbook, line)));
    }

    private static long orZero(Long value) {
        return value == null ? 0 : value;
    }

    private static String orEmpty(String text) {
        return text == null ? "" : text;
    }

    private static long sum(java.util.stream.Stream<Long> values) {
        return values.mapToLong(Long::longValue).sum();
    }

    private static String firstNonNull(String... values) {
        for (var value : values) {
            if (value != null) {
                return value;
            }
        }
        throw new IllegalStateException();
    }
}
