package mr.cjd.site.auth.infra;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import mr.cjd.site.auth.domaine.LienAEnvoyer;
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
class EnvoiEmailAuth {

    private static final Logger JOURNAL = LoggerFactory.getLogger(EnvoiEmailAuth.class);

    private final JavaMailSender expediteur;
    private final String adresseExpediteur;
    private final String urlAdmin;
    private final ExecutorService executeur = Executors.newVirtualThreadPerTaskExecutor();

    EnvoiEmailAuth(
            JavaMailSender expediteur,
            @Value("${cjd.expediteur}") String adresseExpediteur,
            @Value("${cjd.admin-url}") String urlAdmin) {
        this.expediteur = expediteur;
        this.adresseExpediteur = adresseExpediteur;
        this.urlAdmin = urlAdmin.endsWith("/") ? urlAdmin.substring(0, urlAdmin.length() - 1) : urlAdmin;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void envoyer(LienAEnvoyer demande) {
        executeur.execute(() -> {
            try {
                expedier(demande);
            } catch (Exception e) {
                // Jamais d'adresse ni de lien dans les journaux : le message des exceptions de messagerie contient
                // souvent le destinataire, donc on ne consigne que leur type.
                JOURNAL.error(
                        "Échec d'envoi d'un e-mail d'authentification ({}) : {}",
                        demande.type(),
                        e.getClass().getSimpleName());
            }
        });
    }

    private void expedier(LienAEnvoyer demande) throws MessagingException {
        var lien = urlAdmin + "/connexion/lien/" + demande.jeton();
        var nom = demande.nom();
        String sujet;
        String introduction;
        String validite;
        switch (demande.type()) {
            case INVITATION -> {
                sujet = "Invitation au backoffice du C.J.D.";
                introduction = "Vous êtes invité(e) à rejoindre le backoffice du Club des Jeunes de Dafort.";
                validite = "Ce lien est valable 7 jours et ne fonctionne qu'une seule fois.";
            }
            case REINITIALISATION -> {
                sujet = "Réinitialisation de votre mot de passe C.J.D.";
                introduction = "Vous avez demandé à changer votre mot de passe du backoffice du C.J.D.";
                validite = "Ce lien est valable 15 minutes et ne fonctionne qu'une seule fois.";
            }
            default -> {
                sujet = "Votre lien de connexion au backoffice du C.J.D.";
                introduction = "Voici votre lien de connexion au backoffice du Club des Jeunes de Dafort.";
                validite = "Ce lien est valable 15 minutes et ne fonctionne qu'une seule fois.";
            }
        }
        var texte =
                "Bonjour %s,%n%n%s%n%n%s%n%n%s%n%nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message."
                        .formatted(nom, introduction, lien, validite);
        var html = "<p>Bonjour %s,</p><p>%s</p><p><a href=\"%s\">Ouvrir le backoffice</a></p><p>%s</p>"
                        .formatted(HtmlUtils.htmlEscape(nom), HtmlUtils.htmlEscape(introduction), lien, validite)
                + "<p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>";

        var message = expediteur.createMimeMessage();
        var aide = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
        aide.setFrom(adresseExpediteur);
        aide.setTo(demande.email());
        aide.setSubject(sujet);
        aide.setText(texte, html);
        expediteur.send(message);
    }
}
