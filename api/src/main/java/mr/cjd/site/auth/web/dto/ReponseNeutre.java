package mr.cjd.site.auth.web.dto;

public record ReponseNeutre(String message) {

    public static final ReponseNeutre LIEN_DEMANDE =
            new ReponseNeutre("Si un compte correspond, un e-mail vient d'être envoyé.");
}
