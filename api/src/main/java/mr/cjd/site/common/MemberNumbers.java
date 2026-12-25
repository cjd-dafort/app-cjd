package mr.cjd.site.common;

/** Numéro de membre permanent affiché {@code CJD-0042} (SPEC 021, FR-001) : partagé par le registre et les cartes. */
public final class MemberNumbers {

    /** Membre qui n'a pas encore de numéro (aucune carte émise). */
    public static final String WITHOUT_NUMBER = "un membre";

    private MemberNumbers() {}

    /** Nul tant que le membre n'a pas de numéro. */
    public static String format(Integer number) {
        return number == null ? null : String.format(java.util.Locale.ROOT, "CJD-%04d", number);
    }

    /** Désigne un membre au journal d'activité, jamais par son nom (SPEC 011.1, FR-006). */
    public static String orUnnamed(Integer number) {
        return number == null ? WITHOUT_NUMBER : format(number);
    }
}
