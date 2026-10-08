package mr.cjd.site.commun;

import java.sql.Timestamp;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Enregistre {@link ActiviteEffectuee} dans la table {@code journal}, dans la transaction de l'émetteur. */
@Component
class JournalEcouteur {

    private final JdbcClient jdbc;

    JournalEcouteur(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    void enregistrer(ActiviteEffectuee activite) {
        jdbc.sql("insert into journal (utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le)"
                        + " values (:acteur, :action, :type, :contenuId, :libelle, :quand)")
                .param("acteur", activite.acteur())
                .param("action", activite.action())
                .param("type", activite.typeContenu())
                .param("contenuId", activite.contenuId())
                .param("libelle", activite.libelle())
                .param("quand", Timestamp.from(activite.quand()))
                .update();
    }
}
