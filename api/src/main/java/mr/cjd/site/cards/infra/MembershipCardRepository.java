package mr.cjd.site.cards.infra;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cards.domain.CardStatus;
import mr.cjd.site.cards.domain.MembershipCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface MembershipCardRepository extends JpaRepository<MembershipCard, UUID> {

    Optional<MembershipCard> findByVerificationCode(String code);

    Optional<MembershipCard> findByMemberIdAndFiscalYearAndStatus(UUID memberId, int fiscalYear, CardStatus status);

    List<MembershipCard> findByMemberIdAndStatus(UUID memberId, CardStatus status);

    List<MembershipCard> findByMemberIdOrderByIssuedAtDesc(UUID memberId);

    List<MembershipCard> findByFiscalYearOrderByPrintedNameAsc(int fiscalYear);

    boolean existsByVerificationCode(String code);

    /** Effacement d'un membre (droit à l'effacement) : ni son nom ni la précision saisie ne restent sur ses cartes. */
    @Modifying
    @Query("update MembershipCard c set c.printedName = :name, c.revocationNote = null where c.memberId = :memberId")
    int renameHolder(UUID memberId, String name);

    /** « Annuler » : ne retire rien si la carte a été scannée, révoquée ou remplacée entre-temps. */
    @Modifying
    @Query("delete from MembershipCard c where c.id = :id and c.verificationCount = 0"
            + " and c.status = mr.cjd.site.cards.domain.CardStatus.ACTIVE")
    int deleteIfNeverVerified(UUID id);

    /** Vérification publique réussie (FR-009) : compteur et date, sans adresse IP. */
    @Modifying
    @Query("update MembershipCard c set c.verificationCount = c.verificationCount + 1, c.lastVerifiedAt = :now"
            + " where c.id = :id")
    void countVerification(UUID id, Instant now);
}
