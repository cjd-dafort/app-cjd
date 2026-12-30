package mr.cjd.site.messages.infra;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.messages.domain.CopyStatus;
import mr.cjd.site.messages.domain.Message;
import mr.cjd.site.messages.domain.MessageStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    boolean existsByContactAndTextAndReceivedAtAfterAndDeletedAtIsNull(String contact, String text, Instant since);

    long countByStatusAndDeletedAtIsNull(MessageStatus status);

    Optional<Message> findByIdAndDeletedAtIsNull(UUID id);

    /** Effacement définitif des messages supprimés avant la limite (SPEC 034, FR-006). */
    @Modifying
    @Query("delete from Message m where m.deletedAt < :limit")
    int eraseDeletedBefore(Instant limit);

    /** Identifiants des copies à envoyer ou à relancer dont l'heure est venue (R-06). */
    @Query(
            "select m.id from Message m where m.copyStatus = :status and m.copyNextAttemptAt <= :now and m.deletedAt is null"
                    + " order by m.copyNextAttemptAt")
    List<UUID> dueCopies(CopyStatus status, Instant now);

    /** Purge : messages traités avant la limite (R-07). Renvoie le nombre de lignes supprimées. */
    @Modifying
    @Query("delete from Message m where m.status = mr.cjd.site.messages.domain.MessageStatus.HANDLED"
            + " and m.handledAt < :limit and m.deletedAt is null")
    int deleteHandledBefore(Instant limit);
}
