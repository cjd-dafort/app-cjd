package mr.cjd.site.demo;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Set;
import javax.sql.DataSource;
import org.springframework.jdbc.datasource.TransactionAwareDataSourceProxy;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * SPEC 025, FR-010 : source de données de la seconde instance Flyway. Flyway valide lui-même ses lots ({@code commit},
 * {@code setAutoCommit}) ; dans la transaction du chargement, ces appels sont ignorés : seule la transaction Spring
 * valide, après le contrôle final, et un refus annule donc aussi les lots.
 */
class SpringCommitDataSource extends TransactionAwareDataSourceProxy {

    /** Réactiver {@code autoCommit} valide aussi la transaction en cours (JDBC). */
    private static final Set<String> COMMITTING = Set.of("commit", "setAutoCommit");

    SpringCommitDataSource(DataSource target) {
        super(target);
    }

    @Override
    public Connection getConnection() throws SQLException {
        var connection = super.getConnection();
        return (Connection) Proxy.newProxyInstance(
                Connection.class.getClassLoader(), new Class<?>[] {Connection.class}, (proxy, method, args) -> {
                    if (COMMITTING.contains(method.getName())
                            && TransactionSynchronizationManager.isActualTransactionActive()) {
                        return null;
                    }
                    try {
                        return method.invoke(connection, args);
                    } catch (InvocationTargetException e) {
                        throw e.getTargetException();
                    }
                });
    }
}
