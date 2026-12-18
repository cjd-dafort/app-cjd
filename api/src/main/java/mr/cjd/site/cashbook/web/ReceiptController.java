package mr.cjd.site.cashbook.web;

import java.io.IOException;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.domain.TransactionService;
import mr.cjd.site.cashbook.web.dto.ReceiptDto;
import mr.cjd.site.common.ApiError;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Justificatifs (FR-004, FR-007, research R-05) : envoyés avant l'opération, lus seulement par un administrateur ou un
 * trésorier connecté, jamais mis en cache ni servis par {@code /media}.
 */
@RestController
@RequestMapping("/api/admin/cashbook/receipts")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class ReceiptController {

    private final TransactionService service;

    ReceiptController(TransactionService service) {
        this.service = service;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    ReceiptDto upload(@RequestParam("file") MultipartFile file, @AuthenticationPrincipal CurrentUser actor)
            throws IOException {
        if (file == null || file.isEmpty()) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Fichier manquant", "Joignez un justificatif");
        }
        return ReceiptDto.of(service.upload(file.getBytes(), actor.id()));
    }

    @GetMapping("/{id}")
    ResponseEntity<InputStreamResource> read(
            @PathVariable UUID id, @RequestParam(name = "download", defaultValue = "false") boolean download) {
        var receipt = service.receipt(id);
        var pdf = receipt.getContentType().equals(MediaType.APPLICATION_PDF_VALUE);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(receipt.getContentType()))
                .contentLength(receipt.getSize())
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                                .filename("justificatif-" + id + (pdf ? ".pdf" : ".jpg"))
                                .build()
                                .toString())
                .body(new InputStreamResource(service.readReceipt(receipt)));
    }
}
