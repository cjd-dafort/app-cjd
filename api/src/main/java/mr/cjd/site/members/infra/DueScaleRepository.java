package mr.cjd.site.members.infra;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import mr.cjd.site.members.domain.DueScale;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface DueScaleRepository extends JpaRepository<DueScale, Integer> {

    /** Verrou du barème pendant son changement (R-05) : l'encaissement lit la même ligne en partage. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from DueScale s where s.fiscalYear = :fiscalYear")
    Optional<DueScale> findForUpdate(int fiscalYear);

    /** Tous les barèmes en partage : un changement de fiche peut toucher plusieurs exercices. */
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select s from DueScale s order by s.fiscalYear")
    List<DueScale> findAllForShare();

    /** Lecture partagée : un encaissement attend la fin d'un changement de barème, et l'inverse. */
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select s from DueScale s where s.fiscalYear = :fiscalYear")
    Optional<DueScale> findForShare(int fiscalYear);
}
