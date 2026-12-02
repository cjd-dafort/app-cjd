package mr.cjd.site.cashbook.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashCategory;
import mr.cjd.site.cashbook.domain.CategoryDirection;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CashCategoryRepository extends JpaRepository<CashCategory, UUID> {

    List<CashCategory> findAllByOrderByDirectionAscNameFrAsc();

    boolean existsByDirectionAndNameFrIgnoreCase(CategoryDirection direction, String nameFr);

    boolean existsByDirectionAndNameFrIgnoreCaseAndIdNot(CategoryDirection direction, String nameFr, UUID id);

    default boolean nameTaken(CategoryDirection direction, String nameFr, UUID except) {
        return except == null
                ? existsByDirectionAndNameFrIgnoreCase(direction, nameFr)
                : existsByDirectionAndNameFrIgnoreCaseAndIdNot(direction, nameFr, except);
    }
}
