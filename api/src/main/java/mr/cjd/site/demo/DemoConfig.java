package mr.cjd.site.demo;

import javax.sql.DataSource;
import mr.cjd.site.demo.migration.V001_2__DemoMedia;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.settings.api.SettingsApi;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * SPEC 025 : chargement des données de démonstration au démarrage, seulement si {@code cjd.demo.mode=true}.
 *
 * <p>Une seconde instance Flyway applique les lots de {@code db/demo} après la structure, avec son propre historique
 * ({@code flyway_demo_history}, FR-006). Elle passe par la transaction Spring (proxy de la source de données) : lots
 * SQL, photos traitées par le module médias et contrôle final forment une seule transaction (research R-04, FR-010).
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "cjd.demo.mode", havingValue = "true")
class DemoConfig {

    @Bean
    DemoLoader demoLoader(
            DataSource dataSource,
            PlatformTransactionManager transactions,
            MediaApi media,
            SettingsApi settings,
            Environment environment,
            @Value("${cjd.demo.locations:classpath:db/demo}") String[] locations) {
        var flyway = Flyway.configure()
                .dataSource(new SpringCommitDataSource(dataSource))
                .locations(locations)
                .table("flyway_demo_history")
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .outOfOrder(true)
                .group(true)
                .validateOnMigrate(true)
                // Retour arrière : la version N-1 accepte un lot plus récent, même hors ordre (comme application.yml).
                .ignoreMigrationPatterns("*:missing", "*:future")
                .javaMigrations(new V001_2__DemoMedia(media, settings))
                .load();
        return new DemoLoader(flyway, new TransactionTemplate(transactions), environment, dataSource);
    }

    static class DemoLoader implements SmartInitializingSingleton {

        private static final Logger LOG = LoggerFactory.getLogger(DemoLoader.class);

        private final Flyway flyway;
        private final TransactionTemplate transaction;
        private final Environment environment;
        private final DataSource dataSource;

        DemoLoader(Flyway flyway, TransactionTemplate transaction, Environment environment, DataSource dataSource) {
            this.flyway = flyway;
            this.transaction = transaction;
            this.environment = environment;
            this.dataSource = dataSource;
        }

        /** Après tous les beans (structure migrée, module médias prêt), avant l'ouverture du serveur web. */
        @Override
        public void afterSingletonsInstantiated() {
            if (environment.containsProperty("cjd.command")) {
                return; // « migrate » et « create-admin » restent sans démonstration (research R-06)
            }
            load();
        }

        void load() {
            boolean firstLoad = flyway.info().current() == null;
            if (firstLoad) {
                refuseFilledDatabase();
            }
            long start = System.nanoTime();
            try {
                var result = transaction.execute(status -> {
                    var migrated = flyway.migrate();
                    checkData(firstLoad);
                    return migrated;
                });
                long ms = (System.nanoTime() - start) / 1_000_000;
                if (result == null || result.migrationsExecuted == 0) {
                    var current = flyway.info().current();
                    LOG.info("Démonstration : à jour (dernier lot V{})", current == null ? "-" : current.getVersion());
                } else {
                    LOG.info(
                            "Démonstration : {} lot(s) appliqué(s) en {} ms : {}",
                            result.migrationsExecuted,
                            ms,
                            result.migrations.stream().map(m -> "V" + m.version).toList());
                }
            } catch (FlywayException e) {
                var message = e.getMessage() == null ? "" : e.getMessage();
                if (message.contains("checksum mismatch")) {
                    throw new IllegalStateException(
                            "Démonstration : un lot déjà appliqué a été modifié ; écrire un nouveau lot ou remettre à"
                                    + " zéro. " + message,
                            e);
                }
                throw new IllegalStateException("Démonstration : échec du chargement : " + message, e);
            }
        }

        /**
         * Au premier chargement, la base ne contient que les lots : un écart est une erreur de lot et annule tout. Ensuite,
         * elle contient aussi les saisies du backoffice, qui accepte par exemple un portrait sans description : elles ne
         * doivent jamais empêcher le démarrage.
         */
        private void checkData(boolean firstLoad) {
            var faults = DemoDataCheck.faults(dataSource);
            if (faults.isEmpty()) {
                return;
            }
            var message = "Démonstration : données invalides : " + String.join(" ; ", faults);
            if (firstLoad) {
                throw new IllegalStateException(message);
            }
            LOG.warn("{} (saisie du backoffice ou lot récent : à corriger, le démarrage continue)", message);
        }

        /**
         * Une base qui a déjà du contenu mais aucun lot de démonstration (ancien {@code seed-demo.mjs}, ou vraies
         * données) recevrait des doublons : on refuse, et on demande une remise à zéro (hypothèse « Bases déjà
         * remplies par le script »).
         */
        private void refuseFilledDatabase() {
            try (var connection = dataSource.getConnection();
                    var rs = connection
                            .createStatement()
                            .executeQuery("SELECT (SELECT count(*) FROM action) + (SELECT count(*) FROM board_member)"
                                    + " + (SELECT count(*) FROM news) + (SELECT count(*) FROM member)")) {
                rs.next();
                if (rs.getLong(1) > 0) {
                    throw new IllegalStateException(
                            "Démonstration : la base contient déjà du contenu, sans historique de démonstration (ancien"
                                    + " script seed-demo.mjs ou données réelles). Remettez-la à zéro avant d'activer"
                                    + " le mode démonstration (SPEC 025).");
                }
            } catch (java.sql.SQLException e) {
                throw new IllegalStateException("Démonstration : lecture de la base impossible", e);
            }
        }
    }
}
