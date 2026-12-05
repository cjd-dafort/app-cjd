package mr.cjd.site.cashbook.web.dto;

import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashReceipt;

public record ReceiptDto(UUID id, String contentType, long size) {

    public static ReceiptDto of(CashReceipt receipt) {
        return receipt == null ? null : new ReceiptDto(receipt.getId(), receipt.getContentType(), receipt.getSize());
    }
}
