package mr.cjd.site.auth.domain;

/** Raison pour laquelle un lien est demandé. */
public enum LinkReason {
    LOGIN(TokenType.LOGIN),
    PASSWORD_RESET(TokenType.PASSWORD_RESET);

    private final TokenType typeToken;

    LinkReason(TokenType typeToken) {
        this.typeToken = typeToken;
    }

    public TokenType typeToken() {
        return typeToken;
    }
}
