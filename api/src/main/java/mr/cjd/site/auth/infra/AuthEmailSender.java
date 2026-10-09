package mr.cjd.site.auth.infra;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import mr.cjd.site.auth.domain.LinkToSend;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;

/**
 * E-mails d'authentification (connexion, invitation, réinitialisation), en français. L'envoi se fait après la
 * validation de la transaction et hors du fil de la requête : le temps de réponse ne révèle pas si un compte existe
 * (R-06). Le lien pointe vers la page Angular du backoffice, jamais vers l'API (R-03).
 */
@Component
class AuthEmailSender {

    private static final Logger AUDIT_LOG = LoggerFactory.getLogger(AuthEmailSender.class);

    private final JavaMailSender sender;
    private final String senderAddress;
    private final String urlAdmin;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

    AuthEmailSender(
            JavaMailSender sender,
            @Value("${cjd.sender}") String senderAddress,
            @Value("${cjd.admin-url}") String urlAdmin) {
        this.sender = sender;
        this.senderAddress = senderAddress;
        this.urlAdmin = urlAdmin.endsWith("/") ? urlAdmin.substring(0, urlAdmin.length() - 1) : urlAdmin;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void send(LinkToSend request) {
        executor.execute(() -> {
            try {
                dispatch(request);
            } catch (Exception e) {
                // Jamais d'adresse ni de lien dans les journaux : le message des exceptions de messagerie contient
                // souvent le destinataire, donc on ne consigne que leur type.
                AUDIT_LOG.error(
                        "Échec d'envoi d'un e-mail d'authentification ({}) : {}",
                        request.type(),
                        e.getClass().getSimpleName());
            }
        });
    }

    private void dispatch(LinkToSend request) throws MessagingException {
        var link = urlAdmin + "/login/link/" + request.token();
        var name = request.name();
        String subject;
        String introduction;
        String validity;
        switch (request.type()) {
            case INVITATION -> {
                subject = "Invitation au backoffice du C.J.D.";
                introduction = "Vous êtes invité(e) à rejoindre le backoffice du Club des Jeunes de Dafort.";
                validity = "Ce lien est valable 7 jours et ne fonctionne qu'une seule fois.";
            }
            case PASSWORD_RESET -> {
                subject = "Réinitialisation de votre mot de passe C.J.D.";
                introduction = "Vous avez demandé à changer votre mot de passe du backoffice du C.J.D.";
                validity = "Ce lien est valable 15 minutes et ne fonctionne qu'une seule fois.";
            }
            default -> {
                subject = "Votre lien de connexion au backoffice du C.J.D.";
                introduction = "Voici votre lien de connexion au backoffice du Club des Jeunes de Dafort.";
                validity = "Ce lien est valable 15 minutes et ne fonctionne qu'une seule fois.";
            }
        }
        var text =
                "Bonjour %s,%n%n%s%n%n%s%n%n%s%n%nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message."
                        .formatted(name, introduction, link, validity);
        var html = "<p>Bonjour %s,</p><p>%s</p><p><a href=\"%s\">Ouvrir le backoffice</a></p><p>%s</p>"
                        .formatted(HtmlUtils.htmlEscape(name), HtmlUtils.htmlEscape(introduction), link, validity)
                + "<p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>";

        var message = sender.createMimeMessage();
        var help = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
        help.setFrom(senderAddress);
        help.setTo(request.email());
        help.setSubject(subject);
        help.setText(text, html);
        sender.send(message);
    }
}
