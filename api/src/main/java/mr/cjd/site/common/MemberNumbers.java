package mr.cjd.site.common;

/** Numéro de membre permanent affiché {@code CJD-0042} (SPEC 021, FR-001) : partagé par le registre et les cartes. */
public final class MemberNumbers {

    private MemberNumbers() {}

    /** Nul tant que le membre n'a pas de numéro. */
    public static String format(Integer number) {
        return number == null ? null : String.format(java.util.Locale.ROOT, "CJD-%04d", number);
    }
}
