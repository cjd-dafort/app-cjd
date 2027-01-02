package mr.cjd.site.clubimport;

import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import mr.cjd.site.cashbook.CashBookIntegrationTest;
import mr.cjd.site.cashbook.api.CashIntake;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;

/** Classeurs fictifs chargés dans l'application démarrée, pour vérifier ce que montre le backoffice. */
abstract class LoadedImportTest extends CashBookIntegrationTest {

    @Autowired
    ClubDataImport loader;

    @Autowired
    CashIntake cash;

    @Autowired
    Clock clock;

    @TempDir
    Path folder;

    UUID author;
    ClubDataImport.Summary summary;

    @BeforeEach
    void load() {
        author = createUser(address(), "ADMIN", "ACTIVE");
        summary = loader.load(data(new SampleWorkbooks()), author);
    }

    ClubData data(SampleWorkbooks sample) {
        return WorkbookCheck.check(sample.write(folder), cash.expenseCategories(), LocalDate.now(clock))
                .data();
    }
}
