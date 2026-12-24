package mr.cjd.site.members.api;

/** Numéro de membre tel qu'il s'affiche ; désigne un membre au journal d'activité, jamais son nom (SPEC 011.1, FR-006). */
public final class MemberNumbers {

    /** Membre qui n'a pas encore de numéro (aucune carte émise). */
    public static final String WITHOUT_NUMBER = "un membre";

    private MemberNumbers() {}

    /** « CJD-0009 ». */
    public static String format(int number) {
        return String.format("CJD-%04d", number);
    }

    public static String orUnnamed(Integer number) {
        return number == null ? WITHOUT_NUMBER : format(number);
    }
}
