package mr.cjd.site.messages.infra;

import jakarta.mail.MessagingException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.domain.ContactType;
import mr.cjd.site.messages.domain.Profile;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * Copie e-mail d'un message du formulaire (R-06), en français : profil, nom, contact, langue du site, date, texte,
 * lien vers le message dans le backoffice et, si le contact est un téléphone, lien de réponse WhatsApp prérempli. Texte
 * et HTML construits ici (échappés), sans modèle externe. Le nom est nettoyé (une seule ligne) : aucune injection
 * d'en-tête n'est possible dans l'objet.
 */
@Component
public class MessageMailer {

    /** Ce qu'il faut du message pour l'envoyer (copié hors transaction). */
    public record Mail(
            UUID id,
            String name,
            String contact,
            ContactType contactType,
            Profile profile,
            String text,
            Language language,
            java.time.Instant receivedAt) {}

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy 'à' HH:mm", Locale.FRENCH)
            .withZone(ZoneId.of("Africa/Nouakchott"));

    private final JavaMailSender sender;
    private final String senderAddress;
    private final String adminUrl;

    MessageMailer(
            JavaMailSender sender,
            @Value("${cjd.sender}") String senderAddress,
            @Value("${cjd.admin-url}") String adminUrl) {
        this.sender = sender;
        this.senderAddress = senderAddress;
        this.adminUrl = adminUrl.endsWith("/") ? adminUrl.substring(0, adminUrl.length() - 1) : adminUrl;
    }

    /** Envoie la copie à {@code recipient} ; lève une exception si le serveur d'e-mail refuse. */
    public void send(Mail mail, String recipient, String associationName) throws MessagingException {
        var profile = profileLabel(mail.profile());
        var language = mail.language() == Language.AR ? "arabe" : "français";
        var date = DATE.format(mail.receivedAt());
        var link = adminUrl + "/messages/" + mail.id();
        var whatsapp = mail.contactType() == ContactType.PHONE ? whatsappLink(mail, associationName) : null;

        var text = new StringBuilder()
                .append("Nouveau message reçu sur le site.\n\n")
                .append("De : ")
                .append(mail.name())
                .append(" (")
                .append(profile)
                .append(")\n")
                .append("Contact : ")
                .append(mail.contact())
                .append('\n')
                .append("Langue du site : ")
                .append(language)
                .append('\n')
                .append("Reçu le : ")
                .append(date)
                .append("\n\n")
                .append(mail.text())
                .append("\n\n")
                .append("Ouvrir dans le backoffice : ")
                .append(link)
                .append('\n');
        if (whatsapp != null) {
            text.append("Répondre sur WhatsApp : ").append(whatsapp).append('\n');
        }

        var html = new StringBuilder()
                .append("<p>Nouveau message reçu sur le site.</p>")
                .append("<p><strong>")
                .append(esc(mail.name()))
                .append("</strong> (")
                .append(esc(profile))
                .append(")<br>")
                .append("Contact : ")
                .append(esc(mail.contact()))
                .append("<br>")
                .append("Langue du site : ")
                .append(language)
                .append("<br>")
                .append("Reçu le : ")
                .append(date)
                .append("</p>")
                .append("<blockquote style=\"margin:0;padding:8px 12px;border-inline-start:3px solid #F5B400\">")
                .append(esc(mail.text()).replace("\n", "<br>"))
                .append("</blockquote>")
                .append("<p><a href=\"")
                .append(esc(link))
                .append("\">Ouvrir dans le backoffice</a>");
        if (whatsapp != null) {
            html.append(" · <a href=\"").append(esc(whatsapp)).append("\">Répondre sur WhatsApp</a>");
        }
        html.append("</p>");

        var message = sender.createMimeMessage();
        var help = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
        help.setFrom(senderAddress);
        help.setTo(recipient);
        if (mail.contactType() == ContactType.EMAIL) {
            help.setReplyTo(mail.contact());
        }
        help.setSubject("Nouveau message de " + mail.name() + " (" + profile + ")");
        help.setText(text.toString(), html.toString());
        sender.send(message);
    }

    /** Lien WhatsApp vers le numéro du visiteur, avec la formule d'accueil dans la langue de son message (R-11). */
    static String whatsappLink(Mail mail, String associationName) {
        var number = mail.contact().replace("+", "");
        var greeting = mail.language() == Language.AR
                ? "مرحبا " + mail.name() + "، شكرا على رسالتك إلى " + associationName + "."
                : "Bonjour " + mail.name() + ", merci pour votre message envoyé à " + associationName + ".";
        return "https://wa.me/" + number + "?text="
                + URLEncoder.encode(greeting, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String profileLabel(Profile profile) {
        return switch (profile) {
            case PARENT_OR_STUDENT -> "Parent ou élève";
            case FUTURE_VOLUNTEER -> "Futur bénévole";
            case DONOR -> "Donateur";
            case NGO_OR_FUNDER -> "ONG ou bailleur de fonds";
            case COMPANY -> "Entreprise";
            case PUBLIC_INSTITUTION -> "Institution publique";
        };
    }

    private static String esc(String text) {
        return HtmlUtils.htmlEscape(text);
    }
}
