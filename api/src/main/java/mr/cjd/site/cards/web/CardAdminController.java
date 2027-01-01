package mr.cjd.site.cards.web;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cards.domain.CardService;
import mr.cjd.site.cards.domain.PublicStatus;
import mr.cjd.site.cards.domain.RevocationReason;
import mr.cjd.site.cards.infra.CardPdf;
import mr.cjd.site.cards.web.dto.CardDtos.CardDto;
import mr.cjd.site.cards.web.dto.CardDtos.CardList;
import mr.cjd.site.cards.web.dto.CardDtos.RevokeRequest;
import mr.cjd.site.cards.web.dto.CardDtos.SheetRequest;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Liste et fichiers des cartes (US1, US2) ; ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/cards")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class CardAdminController {

    private final CardService cards;
    private final CardPdf files;
    private final Clock clock;

    CardAdminController(CardService cards, CardPdf files, Clock clock) {
        this.cards = cards;
        this.files = files;
        this.clock = clock;
    }

    @GetMapping
    CardList list(@RequestParam(required = false) Integer fiscalYear, @RequestParam(required = false) String status) {
        var filter = status == null || status.isBlank() ? null : parseStatus(status);
        var listed = cards.list(fiscalYear, filter);
        var now = clock.instant();
        int year = fiscalYear != null ? fiscalYear : cards.currentFiscalYear();
        return new CardList(
                year,
                year + "-" + (year + 1),
                listed.stream()
                        .map(l -> CardDto.of(l.card(), now, l.dueAlert()))
                        .toList());
    }

    record ExportInput(List<UUID> ids) {}

    @PostMapping("/export.csv")
    ResponseEntity<byte[]> export(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return file(
                cards.export(input.ids(), actor.id()),
                new MediaType("text", "csv", StandardCharsets.UTF_8),
                "cartes-" + cards.currentFiscalYear() + "-" + (cards.currentFiscalYear() + 1) + ".csv");
    }

    @GetMapping("/{id}/card.pdf")
    ResponseEntity<byte[]> pdf(@PathVariable UUID id) {
        var print = cards.print(id);
        return file(
                files.cardPdf(print, cards.club()),
                MediaType.APPLICATION_PDF,
                "carte-" + print.memberNumber() + ".pdf");
    }

    @GetMapping("/{id}/card.png")
    ResponseEntity<byte[]> png(@PathVariable UUID id) {
        var print = cards.print(id);
        return file(files.cardPng(print, cards.club()), MediaType.IMAGE_PNG, "carte-" + print.memberNumber() + ".png");
    }

    @PostMapping("/sheet.pdf")
    ResponseEntity<byte[]> sheet(@RequestBody SheetRequest request, @AuthenticationPrincipal CurrentUser actor) {
        var prints = cards.sheet(request == null ? null : request.cardIds(), actor.id());
        return file(files.sheetPdf(prints, cards.club()), MediaType.APPLICATION_PDF, "planche-cartes.pdf");
    }

    /** FR-008 : réémission (perte, erreur) ; l'ancienne carte passe « remplacée ». */
    /** Message WhatsApp prérempli dans la langue choisie par le trésorier, français par défaut (FR-015). */
    @GetMapping("/{id}/share-message")
    ResponseEntity<CardService.ShareMessage> shareMessage(
            @PathVariable UUID id, @RequestParam(defaultValue = "fr") String language) {
        var chosen = "ar".equalsIgnoreCase(language) ? Language.AR : Language.FR;
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cards.shareMessage(id, chosen));
    }

    @PostMapping("/{id}/reissue")
    @ResponseStatus(HttpStatus.CREATED)
    CardDto reissue(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        var card = cards.reissue(id, actor.id());
        return CardDto.of(card, clock.instant(), false, cards.verificationUrl(card));
    }

    /** FR-008 : révocation définitive, réservée à l'administrateur. */
    @PostMapping("/{id}/revoke")
    @PreAuthorize("hasRole('ADMIN')")
    CardDto revoke(
            @PathVariable UUID id,
            @RequestBody(required = false) RevokeRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        var reason = request == null ? null : RevocationReason.parse(request.reason());
        var note = request == null ? null : request.note();
        return CardDto.of(cards.revoke(id, reason, note, actor.id()), clock.instant(), false);
    }

    /** SPEC 021.1 : « Annuler » après une génération. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelGeneration(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        cards.cancelGeneration(id, actor.id());
    }

    /** Statut du backoffice : ACTIVE (carte valide), REVOKED, REPLACED, EXPIRED. */
    private static PublicStatus parseStatus(String status) {
        return switch (status) {
            case "ACTIVE" -> PublicStatus.VALID;
            case "REVOKED" -> PublicStatus.REVOKED;
            case "REPLACED" -> PublicStatus.REPLACED;
            case "EXPIRED" -> PublicStatus.EXPIRED;
            default -> throw new ApiError(HttpStatus.BAD_REQUEST, "Statut inconnu", "Filtre de statut invalide.");
        };
    }

    static ResponseEntity<byte[]> file(byte[] content, MediaType type, String filename) {
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(filename)
                                .build()
                                .toString())
                .body(content);
    }
}
