package mr.cjd.site.members.web;

import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.members.domain.DueReceiptService;
import mr.cjd.site.members.infra.DueReceiptPdf;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Reçu PDF, message du reçu et relance (SPEC 022, US2 et US5) : ADMIN et TREASURER, jamais mis en cache. */
@RestController
@RequestMapping("/api/admin/dues")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class DueReceiptController {

    private final DueReceiptService receipts;
    private final DueReceiptPdf pdf;

    DueReceiptController(DueReceiptService receipts, DueReceiptPdf pdf) {
        this.receipts = receipts;
        this.pdf = pdf;
    }

    @GetMapping("/payments/{id}/receipt.pdf")
    ResponseEntity<byte[]> receipt(@PathVariable UUID id) {
        var receipt = receipts.print(id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline()
                                .filename("recu-" + receipt.number() + ".pdf")
                                .build()
                                .toString())
                .body(pdf.render(receipt));
    }

    @GetMapping("/payments/{id}/message")
    ResponseEntity<DueReceiptService.Message> message(
            @PathVariable UUID id, @RequestParam(required = false) Language language) {
        return noStore(receipts.receiptMessage(id, language));
    }

    @GetMapping("/{memberId}/{fiscalYear}/reminder")
    ResponseEntity<DueReceiptService.Message> reminder(
            @PathVariable UUID memberId,
            @PathVariable int fiscalYear,
            @RequestParam(required = false) Language language) {
        return noStore(receipts.reminder(memberId, fiscalYear, language));
    }

    private static ResponseEntity<DueReceiptService.Message> noStore(DueReceiptService.Message message) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(message);
    }
}
