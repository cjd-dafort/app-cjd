package mr.cjd.site.reports.web.dto;

import java.time.LocalDate;
import java.util.UUID;
import mr.cjd.site.reports.domain.GrantService;
import mr.cjd.site.reports.domain.GrantStatus;

/** Subvention et ses chiffres (contrat : schéma {@code Grant}). */
public record GrantDto(
        UUID id,
        String funder,
        String title,
        String titleAr,
        long grantedAmount,
        LocalDate startDate,
        LocalDate endDate,
        String agreementReference,
        UUID actionId,
        UUID partnerId,
        String partnerName,
        GrantStatus status,
        boolean hasAgreement,
        long received,
        long spent,
        int spentShare,
        long remaining,
        long toReceive,
        long overrun,
        long receivedOverrun,
        int allocationCount,
        int version) {

    public static GrantDto of(GrantService.View view) {
        var g = view.grant();
        var f = view.figures();
        return new GrantDto(
                g.getId(),
                g.getFunder(),
                g.getTitle(),
                g.getTitleAr(),
                g.getGrantedAmount(),
                g.getStartDate(),
                g.getEndDate(),
                g.getAgreementReference(),
                g.getActionId(),
                g.getPartnerId(),
                view.partnerName(),
                g.getStatus(),
                g.getAgreementKey() != null,
                f.received(),
                f.spent(),
                f.spentShare(),
                f.remaining(),
                f.toReceive(),
                f.overrun(),
                f.receivedOverrun(),
                f.allocationCount(),
                g.getVersion());
    }
}
