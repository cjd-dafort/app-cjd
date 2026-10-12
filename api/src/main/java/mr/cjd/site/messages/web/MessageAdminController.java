package mr.cjd.site.messages.web;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.messages.domain.Message;
import mr.cjd.site.messages.domain.MessageFilter;
import mr.cjd.site.messages.domain.MessageRow;
import mr.cjd.site.messages.domain.MessageService;
import mr.cjd.site.messages.web.dto.MessageList;
import mr.cjd.site.messages.web.dto.MessagePatch;
import mr.cjd.site.messages.web.dto.MessageSummary;
import mr.cjd.site.messages.web.dto.MessageView;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Messagerie du backoffice : lecture et traitement ADMIN + EDITOR ; suppression et export ADMIN (spec FR-012). */
@RestController
@RequestMapping("/api/admin/messages")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class MessageAdminController {

    private static final int PREVIEW = 160;

    private final MessageService service;

    MessageAdminController(MessageService service) {
        this.service = service;
    }

    @GetMapping
    MessageList list(
            @RequestParam(required = false) MessageFilter status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var result = service.list(status, q, page, size);
        var recipient = service.recipient();
        return new MessageList(
                result.items().stream().map(MessageAdminController::summary).toList(),
                result.page(),
                result.size(),
                result.total(),
                new MessageList.Counts(result.all(), result.unread(), result.handled()),
                recipient.isPresent(),
                recipient.orElse(null),
                result.copyFailures());
    }

    @GetMapping("/{id}")
    MessageView read(@PathVariable UUID id) {
        return view(service.open(id));
    }

    @PatchMapping("/{id}")
    MessageView patch(
            @PathVariable UUID id, @RequestBody MessagePatch patch, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.patch(id, patch.handled(), patch.noteGiven(), patch.noteText(), actor.id()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<Void> delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        service.delete(id, actor.id());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/export.csv")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) MessageFilter status,
            @RequestParam(required = false) String q,
            @AuthenticationPrincipal CurrentUser actor) {
        var csv = service.export(status, q, actor.id());
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("messages-" + LocalDate.now() + ".csv")
                                .build()
                                .toString())
                .body(csv);
    }

    private static MessageSummary summary(MessageRow row) {
        var text = row.text().replace('\n', ' ');
        var preview =
                text.length() <= PREVIEW ? text : text.substring(0, PREVIEW - 1).stripTrailing() + "…";
        return new MessageSummary(row.id(), row.name(), row.profile(), row.status(), row.receivedAt(), preview);
    }

    private MessageView view(Message m) {
        var ids = new ArrayList<UUID>();
        if (m.getHandledBy() != null) {
            ids.add(m.getHandledBy());
        }
        if (m.getNoteUpdatedBy() != null) {
            ids.add(m.getNoteUpdatedBy());
        }
        var names = service.authors(ids);
        return new MessageView(
                m.getId(),
                m.getName(),
                m.getContact(),
                m.getContactType(),
                m.getProfile(),
                m.getText(),
                m.getLanguage(),
                m.getStatus(),
                m.getReceivedAt(),
                m.getHandledBy() == null ? null : names.get(m.getHandledBy()),
                m.getHandledAt(),
                m.getInternalNote(),
                m.getNoteUpdatedBy() == null ? null : names.get(m.getNoteUpdatedBy()),
                m.getNoteUpdatedAt(),
                m.getCopyStatus());
    }
}
