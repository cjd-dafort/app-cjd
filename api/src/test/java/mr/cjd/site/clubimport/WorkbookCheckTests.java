package mr.cjd.site.clubimport;

import static mr.cjd.site.clubimport.SampleWorkbooks.DUES;
import static mr.cjd.site.clubimport.SampleWorkbooks.EXPENSES;
import static mr.cjd.site.clubimport.SampleWorkbooks.INCOMES;
import static mr.cjd.site.clubimport.SampleWorkbooks.MEMBERS;
import static mr.cjd.site.clubimport.SampleWorkbooks.day;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/** SPEC 038, US3-1 et SC-005 : chaque anomalie du contrat est signalée, avec son fichier et sa ligne. */
class WorkbookCheckTests {

    private static final Set<String> CATEGORIES = Set.of("Cours et fournitures", "Frais financiers", "Autre");
    private static final LocalDate TODAY = day(2027, 1, 2);

    @TempDir
    Path folder;

    private WorkbookCheck.Result check(SampleWorkbooks sample) {
        return WorkbookCheck.check(sample.write(folder), CATEGORIES, TODAY);
    }

    private static List<String> anomalies(WorkbookCheck.Result result) {
        return result.report().anomalies().stream().map(Object::toString).toList();
    }

    @Test
    @DisplayName("US3-1 : classeurs valides : lignes lues, totaux, écart nul et anomalies non bloquantes")
    void validWorkbooksAreAccepted() {
        var result = check(new SampleWorkbooks());

        assertThat(result.report().blocked()).isFalse();
        assertThat(anomalies(result))
                .containsExactly(
                        "Adhesions:4 PHONE_MISSING",
                        "Sorties:2 NO_RECEIPT",
                        "Sorties:3 PAYEE_IS_ACCOUNT",
                        "Sorties:3 NO_RECEIPT");
        assertThat(result.report().totals().get(Workbook.DUES))
                .isEqualTo(new ImportReport.Totals(3, 3, 800, 800, 800L));
        assertThat(result.data().expectedBalance()).isEqualTo(SampleWorkbooks.BALANCE);
        assertThat(result.data().members())
                .extracting(ClubData.MemberLine::number, ClubData.MemberLine::phone, ClubData.MemberLine::installments)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(1, "22000001", List.of(120L, 240L)),
                        org.assertj.core.groups.Tuple.tuple(2, "33000002", List.of(240L, 180L, 20L)),
                        org.assertj.core.groups.Tuple.tuple(7, null, List.of()));
        assertThat(result.data().incomes())
                .extracting(ClubData.IncomeLine::donation, ClubData.IncomeLine::anonymous, ClubData.IncomeLine::donor)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(true, false, SampleWorkbooks.DONOR),
                        org.assertj.core.groups.Tuple.tuple(true, true, null),
                        org.assertj.core.groups.Tuple.tuple(false, false, null));
    }

    @Test
    @DisplayName("Un don anonyme ne garde ni le donateur ni l'observation, qui peut le nommer")
    void anonymousDonationNamesNobody() {
        var sample = new SampleWorkbooks()
                .set(INCOMES, 2, 1, "Fictif Donateur")
                .set(INCOMES, 2, 2, "Don")
                .set(INCOMES, 2, 5, "Don anonyme de Fictif Donateur");
        assertThat(check(sample).data().incomes()).first().satisfies(line -> {
            assertThat(line.anonymous()).isTrue();
            assertThat(line.donor()).isNull();
            assertThat(line.label()).isEqualTo("Don anonyme");
        });
    }

    static Stream<Arguments> anomalies() {
        return Stream.of(
                blocking("Adhesions:5 TOTAL_MISMATCH", s -> s.set(MEMBERS, 5, 4, 149)),
                blocking("Versements:5 TOTAL_MISMATCH", s -> s.set(DUES, 5, 7, 801)),
                blocking("Versements:2 TOTAL_MISMATCH", s -> s.set(DUES, 2, 7, 340)),
                blocking("Entrees:5 TOTAL_MISMATCH", s -> s.removeLine(INCOMES, 5)),
                blocking("Sorties:4 TOTAL_MISMATCH", s -> s.set(EXPENSES, 4, 3, null)),
                blocking("Adhesions:3 DUPLICATE_ID", s -> s.set(MEMBERS, 3, 0, "M001")),
                blocking("Versements:3 DUPLICATE_ID", s -> s.set(DUES, 3, 0, "M1")),
                blocking("Adhesions:3 UNKNOWN_MEMBER", s -> s.set(DUES, 3, 0, "M009")),
                blocking("Versements:3 UNKNOWN_MEMBER", s -> s.set(DUES, 3, 0, "M009")),
                blocking("Adhesions:3 UNKNOWN_MEMBER", s -> s.set(MEMBERS, 3, 0, "sans numéro")),
                blocking("Adhesions:2 INVALID_NAME", s -> s.set(MEMBERS, 2, 1, null)),
                blocking("Adhesions:2 INVALID_DATE", s -> s.set(MEMBERS, 2, 3, "10/07/2025")),
                blocking("Entrees:2 INVALID_DATE", s -> s.set(INCOMES, 2, 0, TODAY.plusDays(1))),
                blocking("Versements:2 INVALID_DATE", s -> s.set(DUES, 2, 2, day(2025, 7, 11))),
                blocking("Adhesions:2 INVALID_AMOUNT", s -> s.set(MEMBERS, 2, 4, 0)),
                blocking("Versements:2 INVALID_AMOUNT", s -> s.set(DUES, 2, 3, -20)),
                blocking("Entrees:2 INVALID_AMOUNT", s -> s.set(INCOMES, 2, 3, "mille")),
                blocking("Sorties:2 INVALID_AMOUNT", s -> s.set(EXPENSES, 2, 3, 12.5)),
                blocking("Adhesions:2 INVALID_PHONE", s -> s.set(MEMBERS, 2, 2, "12 34")),
                blocking(
                        "Versements:2 NOT_MULTIPLE",
                        s -> s.set(DUES, 2, 3, 130).set(DUES, 2, 7, 370).set(DUES, 5, 7, 810)),
                blocking("Sorties:3 CATEGORY_MISSING", s -> s.withoutDecision("Sorties;3")),
                blocking(
                        "Sorties:3 CATEGORY_MISSING",
                        s -> s.withoutDecision("Sorties;3").decide("Sorties;3;CATEGORIE;Inconnue")),
                blocking("Versements:1 MONTHLY_AMOUNT_MISSING", s -> s.withoutDecision("Versements")),
                blocking("Entrees:4 POSSIBLE_DOUBLE_COUNT", s -> s.set(INCOMES, 4, 2, "Reste cotisation")),
                notBlocking("Adhesions:4 PHONE_MISSING", s -> s),
                notBlocking("Versements:2 NAME_MISMATCH", s -> s.set(DUES, 2, 1, "fictif premier")),
                notBlocking(
                        "Versements:3 PAID_BEFORE_JOINING",
                        s -> s.set(DUES, 3, 3, 40).set(DUES, 3, 4, 200)),
                notBlocking("Entrees:2 DONOR_MISSING", s -> s.set(INCOMES, 2, 1, null)),
                notBlocking("Sorties:3 PAYEE_IS_ACCOUNT", s -> s),
                notBlocking("Sorties:2 PAYEE_IS_ACCOUNT", s -> s.set(EXPENSES, 2, 4, "Via Masrvi 22 00 00 01")),
                blocking("Entrees:2 INVALID_AMOUNT", s -> s.set(INCOMES, 2, 3, 1e15)),
                notBlocking("Sorties:2 NO_RECEIPT", s -> s));
    }

    private static Arguments blocking(String expected, UnaryOperator<SampleWorkbooks> change) {
        return Arguments.of(expected, true, change);
    }

    private static Arguments notBlocking(String expected, UnaryOperator<SampleWorkbooks> change) {
        return Arguments.of(expected, false, change);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("anomalies")
    @DisplayName("SC-005 : chaque anomalie fictive est signalée et bloque seulement si le contrat le dit")
    void everyAnomalyIsReported(String expected, boolean blocks, UnaryOperator<SampleWorkbooks> change) {
        var result = check(change.apply(new SampleWorkbooks()));

        assertThat(anomalies(result)).contains(expected);
        assertThat(result.report().blocked()).isEqualTo(blocks);
        assertThat(result.data() == null).isEqualTo(blocks);
    }

    @Test
    @DisplayName("GARDER accepte une anomalie à trancher, jamais une donnée illisible")
    void keepingAcceptsOnlyDebatableAnomalies() {
        var kept = check(
                new SampleWorkbooks().set(INCOMES, 4, 2, "Reste cotisation").decide("Entrees;4;GARDER;"));
        assertThat(kept.report().blocked()).isFalse();
        assertThat(kept.data().incomes()).hasSize(3);

        var phone = check(new SampleWorkbooks().set(MEMBERS, 2, 2, "12 34").decide("Adhesions;2;GARDER;"));
        assertThat(phone.data().members().getFirst().phone()).isNull();

        var total = check(new SampleWorkbooks().set(MEMBERS, 5, 4, 149).decide("Adhesions;5;GARDER;"));
        assertThat(total.report().blocked()).isFalse();

        var date = check(new SampleWorkbooks().set(MEMBERS, 2, 3, "hier").decide("Adhesions;2;GARDER;"));
        assertThat(date.report().blocked()).isTrue();
    }

    @Test
    @DisplayName("EXCLURE sort la ligne du chargement ; elle figure au rapport, sans son motif")
    void excludedLineIsReportedAndNotLoaded() {
        var result = check(new SampleWorkbooks()
                .set(INCOMES, 4, 2, "Reste cotisation")
                .decide("Entrees;4;EXCLURE;Déjà compté pour Fictif Premier"));

        assertThat(result.data().incomes()).hasSize(2);
        assertThat(result.report().totals().get(Workbook.INCOMES))
                .isEqualTo(new ImportReport.Totals(3, 2, 1500, 1400, 1500L));
        assertThat(printed(result)).contains("Entrees:4 EXCLURE").doesNotContain("Déjà compté");
    }

    @Test
    @DisplayName("Colonne, fichier ou décision inutilisable : refus qui nomme l'endroit, jamais la valeur")
    void unusableInputIsRefused() throws Exception {
        assertThatThrownBy(() -> check(new SampleWorkbooks().set(MEMBERS, 1, 2, "Contact")))
                .isInstanceOf(ImportUsageException.class)
                .hasMessage("Colonne absente dans Adhesions.xlsx : « Téléphone »");
        for (var decision : List.of(
                "Inconnu;2;GARDER;",
                "Sorties;2;SUPPRIMER;",
                "Sorties;99;GARDER;",
                "Sorties;2;CATEGORIE;Autre",
                "Adhesions;2;EXCLURE;motif",
                "Entrees;2;EXCLURE;")) {
            assertThatThrownBy(() -> check(new SampleWorkbooks().decide(decision)))
                    .as(decision)
                    .isInstanceOf(ImportUsageException.class)
                    .hasMessageStartingWith("decisions.csv");
        }
        Files.writeString(new SampleWorkbooks().write(folder).resolve("Sorties.xlsx"), "pas un classeur");
        assertThatThrownBy(() -> WorkbookCheck.check(folder, CATEGORIES, TODAY))
                .hasMessage("Fichier illisible : Sorties.xlsx");
        Files.delete(folder.resolve("Sorties.xlsx"));
        assertThatThrownBy(() -> WorkbookCheck.check(folder, CATEGORIES, TODAY))
                .hasMessage("Fichier absent : Sorties.xlsx");
    }

    private static String printed(WorkbookCheck.Result result) {
        var out = new ByteArrayOutputStream();
        result.report().print(new PrintStream(out, true, StandardCharsets.UTF_8));
        return out.toString(StandardCharsets.UTF_8);
    }
}
