package mr.cjd.site.clubimport;

import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.CjdApplication;
import mr.cjd.site.auth.api.AdminAccounts;
import mr.cjd.site.cashbook.api.CashIntake;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ExitCodeGenerator;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * SPEC 038 : {@code import-club-data <dossier> --author=<email administrateur> [--apply]}. Contrôle à blanc par défaut ;
 * n'écrit qu'avec {@code --apply}. Aucune sortie ne cite une valeur des classeurs, même en cas d'échec : la cause d'une
 * erreur de la base contient la ligne refusée, elle n'est donc jamais affichée (R-10).
 */
@Component
@ConditionalOnProperty(name = "cjd.command", havingValue = ImportGuard.COMMAND)
class ImportCommand implements ApplicationRunner, ExitCodeGenerator {

    static final int EXIT_ANOMALIES = 3;

    private static final String USAGE = "Usage : import-club-data <dossier> --author=<email administrateur> [--apply]";

    private final AdminAccounts admins;
    private final CashIntake cash;
    private final ClubDataImport loader;
    private final Clock clock;
    private final PrintStream out = System.out;
    private int exitCode = CjdApplication.EXIT_FAILURE;

    ImportCommand(AdminAccounts admins, CashIntake cash, ClubDataImport loader, Clock clock) {
        this.admins = admins;
        this.cash = cash;
        this.loader = loader;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        try {
            exitCode = execute(arguments);
        } catch (ImportUsageException e) {
            out.println(e.getMessage());
            exitCode = CjdApplication.EXIT_USAGE;
        } catch (ImportRefusedException e) {
            out.println(e.getMessage());
            exitCode = CjdApplication.EXIT_FAILURE;
        } catch (RuntimeException e) {
            out.println("Échec du chargement (" + e.getClass().getSimpleName() + ") : rien n'a été enregistré.");
            exitCode = CjdApplication.EXIT_FAILURE;
        }
    }

    private int execute(ApplicationArguments arguments) {
        var folder = folder(arguments.getNonOptionArgs());
        var author = admins.findActiveAdmin(author(arguments))
                .orElseThrow(() -> new ImportUsageException("Aucun administrateur actif n'a cette adresse. " + USAGE));
        boolean apply = arguments.containsOption("apply");

        var result = WorkbookCheck.check(folder, cash.expenseCategories(), LocalDate.now(clock));
        result.report().print(out);
        if (result.report().blocked()) {
            out.println("Anomalies bloquantes : rien n'est chargé. Corrigez les classeurs ou complétez decisions.csv.");
            return EXIT_ANOMALIES;
        }
        if (!apply) {
            out.println("Contrôle à blanc réussi : rien n'a été modifié. Ajoutez --apply pour charger.");
            return CjdApplication.EXIT_OK;
        }
        var summary = loader.load(result.data(), author);
        out.printf(
                "Chargement réussi : %d membres, %d opérations, solde %d MRU.%n",
                summary.members(), summary.operations(), summary.balance());
        return CjdApplication.EXIT_OK;
    }

    private static Path folder(List<String> args) {
        if (args.size() != 1) {
            throw new ImportUsageException(USAGE);
        }
        try {
            var folder = Path.of(args.getFirst());
            if (Files.isDirectory(folder)) {
                return folder;
            }
        } catch (InvalidPathException e) {
            // même réponse qu'un dossier absent
        }
        throw new ImportUsageException("Dossier introuvable. " + USAGE);
    }

    private static String author(ApplicationArguments arguments) {
        var values = arguments.getOptionValues("author");
        if (values == null || values.size() != 1 || values.getFirst().isBlank()) {
            throw new ImportUsageException(USAGE);
        }
        return values.getFirst();
    }

    @Override
    public int getExitCode() {
        return exitCode;
    }
}
