package mr.cjd.site.cashbook.api;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * La vraie date d'un versement repris est connue (SPEC 038, FR-025). Publié dans la transaction de la confirmation : le
 * module membres date les paiements et numérote leurs reçus, ou tout est annulé.
 *
 * @param transactionIds recettes de cotisation du versement, dans l'ordre de leur numéro
 */
public record DueDateConfirmed(List<UUID> transactionIds, LocalDate date) {

    public DueDateConfirmed {
        transactionIds = List.copyOf(transactionIds);
    }
}
