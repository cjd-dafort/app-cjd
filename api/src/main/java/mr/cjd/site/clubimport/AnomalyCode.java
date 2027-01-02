package mr.cjd.site.clubimport;

/** Anomalies du contrat {@code import-command.md} ; {@code keepable} : la décision GARDER l'accepte. */
enum AnomalyCode {
    TOTAL_MISMATCH(true, true),
    DUPLICATE_ID(true, false),
    UNKNOWN_MEMBER(true, false),
    INVALID_NAME(true, false),
    INVALID_DATE(true, false),
    INVALID_AMOUNT(true, false),
    INVALID_PHONE(true, true),
    NOT_MULTIPLE(true, true),
    CATEGORY_MISSING(true, false),
    MONTHLY_AMOUNT_MISSING(true, false),
    POSSIBLE_DOUBLE_COUNT(true, true),
    PHONE_MISSING(false, false),
    NAME_MISMATCH(false, false),
    PAID_BEFORE_JOINING(false, false),
    DONOR_MISSING(false, false),
    PAYEE_IS_ACCOUNT(false, false),
    NO_RECEIPT(false, false);

    final boolean blocking;
    final boolean keepable;

    AnomalyCode(boolean blocking, boolean keepable) {
        this.blocking = blocking;
        this.keepable = keepable;
    }
}
