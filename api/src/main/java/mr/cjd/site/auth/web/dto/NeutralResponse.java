package mr.cjd.site.auth.web.dto;

public record NeutralResponse(String message) {

    public static final NeutralResponse LINK_REQUEST =
            new NeutralResponse("Si un compte correspond, un e-mail vient d'être envoyé.");
}
