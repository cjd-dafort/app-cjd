package mr.cjd.site.members.infra;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.members.domain.Due;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DueRepository extends JpaRepository<Due, UUID> {

    Optional<Due> findByMemberIdAndFiscalYear(UUID memberId, int fiscalYear);

    List<Due> findByFiscalYear(int fiscalYear);

    List<Due> findByMemberId(UUID memberId);

    /** Crée la cotisation si elle manque, sans échouer quand deux encaissements arrivent ensemble (R-05). */
    @Modifying
    @Query(
            value = "insert into due (id, member_id, fiscal_year, version) values (uuidv7(), :memberId, :fiscalYear, 0)"
                    + " on conflict (member_id, fiscal_year) do nothing",
            nativeQuery = true)
    void createIfMissing(UUID memberId, int fiscalYear);

    /** Verrou de la cotisation pendant un encaissement ou une annulation (R-05). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Due d where d.memberId = :memberId and d.fiscalYear = :fiscalYear")
    Optional<Due> findForUpdate(UUID memberId, int fiscalYear);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Due d where d.id = :id")
    Optional<Due> findForUpdate(UUID id);

    /** Anonymisation : le motif d'une mensualité particulière peut décrire la personne ; la base en exige un. */
    @Modifying
    @Query(
            "update Due d set d.customReason = 'Motif effacé' where d.memberId = :memberId and d.customReason is not null")
    void eraseReasonsOfMember(UUID memberId);

    void deleteByMemberId(UUID memberId);
}
