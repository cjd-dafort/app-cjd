package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.Size;

/** Aperçu du texte enrichi dans l'éditeur : Markdown saisi, HTML nettoyé renvoyé. */
public final class MarkdownPreview {

    private MarkdownPreview() {}

    public record Request(
            @Size(max = 20_000, message = "20 000 caractères au plus")
            String markdown) {}

    public record Response(String html) {}
}
