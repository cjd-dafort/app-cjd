package mr.cjd.site.members.domain;

import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.members.api.DuesTodoApi;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cotisations en retard : le même calcul que le filtre « En retard » de l'écran des cotisations (SPEC 014). */
@Service
class DuesTodoService implements DuesTodoApi {

    private final DueService dues;

    DuesTodoService(DueService dues) {
        this.dues = dues;
    }

    @Override
    @Transactional(readOnly = true)
    public LateDues lateDues() {
        int year = dues.currentYear();
        return new LateDues(dues.overview(year, DueStatus.LATE).lines().size(), new FiscalYear(year).label());
    }
}
