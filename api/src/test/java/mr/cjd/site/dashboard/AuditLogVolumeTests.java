package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SC-004 : 50 000 activités ; page, filtre et recherche en moins de 200 ms chacun côté API. */
class AuditLogVolumeTests extends JournalIntegrationTest {

    private static final Duration LIMIT = Duration.ofMillis(200);

    @Test
    @DisplayName("50 000 lignes : chaque lecture reste sous 200 ms")
    void staysFastWithFiftyThousandRows() {
        var admin = admin();
        var user = person("Oumar Sow", "ACTIVE");
        jdbc.update("""
                insert into audit_log (user_id, action, content_type, content_id, label, detail, changes, created_at)
                select ?, (array['cash.account.updated', 'news.saved', 'card.issued', 'LOGIN'])[1 + n % 4], 'X', n::text,
                    'Phrase ' || n, 'Élément ' || n,
                    '[{"field":"montant","from":"8 500 MRU","to":"9 000 MRU","masked":false}]'::jsonb,
                    now() - n * interval '20 minutes'
                from generate_series(1, 50000) n
                """, user);
        jdbc.execute("analyze audit_log");
        try {
            for (var query : List.of(
                    "",
                    "?domain=CASH",
                    "?from=" + java.time.LocalDate.now(ZONE).minusDays(29),
                    "?q=element%2049999",
                    "?q=oumar%208500&domain=CARDS",
                    "?page=900")) {
                read(admin, query); // première exécution : plan et classes
                var best = Duration.ofDays(1);
                for (int i = 0; i < 3; i++) {
                    long start = System.nanoTime();
                    read(admin, query);
                    var elapsed = Duration.ofNanos(System.nanoTime() - start);
                    best = elapsed.compareTo(best) < 0 ? elapsed : best;
                }
                assertThat(best).as(query).isLessThan(LIMIT);
            }
        } finally {
            jdbc.update("delete from audit_log");
        }
    }
}
