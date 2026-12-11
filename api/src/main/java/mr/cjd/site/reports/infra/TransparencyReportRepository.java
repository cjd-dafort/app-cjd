package mr.cjd.site.reports.infra;

import java.util.List;
import java.util.Optional;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.reports.domain.TransparencyReport;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransparencyReportRepository extends JpaRepository<TransparencyReport, java.util.UUID> {

    Optional<TransparencyReport> findByFiscalYear(int fiscalYear);

    /** Synthèse d'un exercice antérieur, la plus récente : ses réglages servent de point de départ. */
    Optional<TransparencyReport> findFirstByFiscalYearLessThanOrderByFiscalYearDesc(int fiscalYear);

    /** La synthèse montrée par le site : la plus récente publiée (FR-016). */
    Optional<TransparencyReport> findFirstByStatusNotOrderByFiscalYearDesc(PublicationStatus status);

    List<TransparencyReport> findAllByOrderByFiscalYearDesc();
}
