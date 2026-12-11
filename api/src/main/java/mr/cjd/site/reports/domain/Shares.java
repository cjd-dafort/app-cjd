package mr.cjd.site.reports.domain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/**
 * Pourcentages entiers dont la somme fait exactement 100 (research R-05) : méthode du plus fort reste. Une part non nulle
 * inférieure à 1 % peut valoir 0 : l'écran l'affiche alors « &lt; 1 % ».
 */
public final class Shares {

    private Shares() {}

    public static List<Integer> of(List<Long> amounts) {
        long total = amounts.stream().mapToLong(Long::longValue).sum();
        var result = new ArrayList<Integer>(amounts.size());
        if (total <= 0) {
            amounts.forEach(a -> result.add(0));
            return result;
        }
        int distributed = 0;
        var remainders = new long[amounts.size()];
        for (int i = 0; i < amounts.size(); i++) {
            long scaled = amounts.get(i) * 100;
            int floor = (int) (scaled / total);
            result.add(floor);
            remainders[i] = scaled % total;
            distributed += floor;
        }
        var order = IntStream.range(0, amounts.size())
                .boxed()
                .sorted(Comparator.<Integer>comparingLong(i -> remainders[i])
                        .reversed()
                        .thenComparing(i -> i))
                .toList();
        for (int k = 0; k < 100 - distributed; k++) {
            int i = order.get(k);
            result.set(i, result.get(i) + 1);
        }
        return result;
    }

    /** Part entière (arrondie à l'unité inférieure) de {@code part} sur {@code whole}, 0 si {@code whole} est nul. */
    public static int percent(long part, long whole) {
        return whole <= 0 ? 0 : (int) Math.min(Integer.MAX_VALUE, part * 100 / whole);
    }
}
