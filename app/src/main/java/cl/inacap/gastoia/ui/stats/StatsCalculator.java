package cl.inacap.gastoia.ui.stats;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.util.Money;

/**
 * Cálculos de la pantalla Estadísticas. Solo considera gastos (los ingresos no se suman).
 * No depende de Android, así que se puede probar con JUnit.
 */
public final class StatsCalculator {
    private StatsCalculator() {}

    public enum Period { WEEK, MONTH, YEAR }

    /** Una barra del gráfico. */
    public static class Bar {
        public final String label;
        public final long value;
        public final boolean current;

        Bar(String label, long value, boolean current) {
            this.label = label;
            this.value = value;
            this.current = current;
        }
    }

    /** Una fila de "Por categoría". */
    public static class CategoryShare {
        public final String name;
        public final long amount;
        public final int percent;

        CategoryShare(String name, long amount, int percent) {
            this.name = name;
            this.amount = amount;
            this.percent = percent;
        }
    }

    /** Todo lo que muestra la pantalla para un periodo. */
    public static class Result {
        public String totalLabel;
        public long total;
        public String totalDetail;
        public String chartTitle;
        public String chartRange;
        public final List<Bar> bars = new ArrayList<>();
        public final List<CategoryShare> categories = new ArrayList<>();
        public String key1Label, key1Value, key1Detail;
        public String key2Label, key2Value, key2Detail;
    }

    static final String[] DIAS = {"Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"};
    static final String[] MESES_CORTOS = {"Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"};
    static final String[] MESES = {"enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
            "septiembre", "octubre", "noviembre", "diciembre"};
    private static final int MAX_CATEGORIES = 4;

    public static Result compute(List<Movement> movements, Period period, Calendar today) {
        List<Movement> gastos = new ArrayList<>();
        for (Movement m : movements) if (m.type == MovementType.GASTO) gastos.add(m);
        switch (period) {
            case WEEK: return week(gastos, today);
            case YEAR: return year(gastos, today);
            default: return month(gastos, today);
        }
    }

    // ---------- Semana (lunes a domingo) ----------

    private static Result week(List<Movement> gastos, Calendar today) {
        Result r = new Result();
        Calendar start = startOfWeek(today);
        String[] days = new String[7];
        Calendar c = (Calendar) start.clone();
        for (int i = 0; i < 7; i++) {
            days[i] = iso(c);
            c.add(Calendar.DAY_OF_MONTH, 1);
        }
        Calendar prevStart = (Calendar) start.clone();
        prevStart.add(Calendar.DAY_OF_MONTH, -7);
        Calendar prevEnd = (Calendar) start.clone();
        prevEnd.add(Calendar.DAY_OF_MONTH, -1);

        List<Movement> inPeriod = between(gastos, days[0], days[6]);
        r.total = sum(inPeriod);
        long prev = sum(between(gastos, iso(prevStart), iso(prevEnd)));

        Calendar end = (Calendar) start.clone();
        end.add(Calendar.DAY_OF_MONTH, 6);
        r.totalLabel = "Gastado " + weekRange(start, end);
        r.totalDetail = compare(r.total, prev, "la semana anterior");

        r.chartTitle = "Gasto por día";
        r.chartRange = "Esta semana";
        String todayIso = iso(today);
        for (int i = 0; i < 7; i++) {
            r.bars.add(new Bar(DIAS[i], sum(between(gastos, days[i], days[i])), days[i].equals(todayIso)));
        }
        fillCategories(r, inPeriod);
        dailyAverage(r, 7);
        biggestExpense(r, inPeriod);
        return r;
    }

    // ---------- Mes ----------

    private static Result month(List<Movement> gastos, Calendar today) {
        Result r = new Result();
        int y = today.get(Calendar.YEAR);
        int m = today.get(Calendar.MONTH);
        List<Movement> inPeriod = inMonth(gastos, y, m);
        r.total = sum(inPeriod);

        Calendar prevCal = (Calendar) today.clone();
        prevCal.set(Calendar.DAY_OF_MONTH, 1);
        prevCal.add(Calendar.MONTH, -1);
        int py = prevCal.get(Calendar.YEAR);
        int pm = prevCal.get(Calendar.MONTH);
        long prev = sum(inMonth(gastos, py, pm));

        r.totalLabel = "Gastado en " + MESES[m];
        r.totalDetail = compare(r.total, prev, "en " + MESES[pm]);

        r.chartTitle = "Gasto por mes";
        r.chartRange = "Últimos 6 meses";
        Calendar c = (Calendar) today.clone();
        c.set(Calendar.DAY_OF_MONTH, 1);
        c.add(Calendar.MONTH, -5);
        for (int i = 0; i < 6; i++) {
            int cy = c.get(Calendar.YEAR);
            int cm = c.get(Calendar.MONTH);
            r.bars.add(new Bar(MESES_CORTOS[cm], sum(inMonth(gastos, cy, cm)), i == 5));
            c.add(Calendar.MONTH, 1);
        }
        fillCategories(r, inPeriod);
        dailyAverage(r, today.getActualMaximum(Calendar.DAY_OF_MONTH));
        biggestExpense(r, inPeriod);
        return r;
    }

    // ---------- Año (enero al mes actual) ----------

    private static Result year(List<Movement> gastos, Calendar today) {
        Result r = new Result();
        int y = today.get(Calendar.YEAR);
        int current = today.get(Calendar.MONTH);
        int months = current + 1;
        List<Movement> inPeriod = new ArrayList<>();
        String prefix = String.format(Locale.US, "%04d-", y);
        for (Movement mv : gastos) if (mv.date != null && mv.date.startsWith(prefix)) inPeriod.add(mv);
        r.total = sum(inPeriod);
        long average = Math.round(r.total / (double) months);

        String range = months == 1 ? MESES_CORTOS[0].toLowerCase(Locale.ROOT)
                : "ene – " + MESES_CORTOS[current].toLowerCase(Locale.ROOT);
        r.totalLabel = "Gastado en " + y;
        r.totalDetail = "Promedio de " + Money.format(average) + " al mes (" + range + ")";

        r.chartTitle = "Gasto por mes";
        r.chartRange = (months == 1 ? "Ene " : "Ene – " + MESES_CORTOS[current].toLowerCase(Locale.ROOT) + " ") + y;
        long bestValue = -1;
        int bestMonth = -1;
        for (int i = 0; i < months; i++) {
            long v = sum(inMonth(gastos, y, i));
            r.bars.add(new Bar(MESES_CORTOS[i], v, i == current));
            if (v > bestValue) {
                bestValue = v;
                bestMonth = i;
            }
        }
        fillCategories(r, inPeriod);

        r.key1Label = "Promedio mensual";
        r.key1Value = Money.format(average);
        r.key1Detail = "en " + months + (months == 1 ? " mes" : " meses");
        r.key2Label = "Mes con más gasto";
        if (bestValue > 0) {
            r.key2Value = Money.format(bestValue);
            r.key2Detail = capitalize(MESES[bestMonth]);
        } else {
            r.key2Value = Money.format(0);
            r.key2Detail = "—";
        }
        return r;
    }

    // ---------- Partes comunes ----------

    private static void dailyAverage(Result r, int days) {
        r.key1Label = "Promedio diario";
        r.key1Value = Money.format(Math.round(r.total / (double) days));
        r.key1Detail = "en " + days + " días";
    }

    private static void biggestExpense(Result r, List<Movement> inPeriod) {
        Movement best = null;
        for (Movement m : inPeriod) if (best == null || m.amount > best.amount) best = m;
        r.key2Label = "Mayor gasto";
        r.key2Value = Money.format(best == null ? 0 : best.amount);
        r.key2Detail = best == null ? "—" : best.merchant;
    }

    /** Categorías de mayor a menor; si hay más de 4, las menores se agrupan en "Otras". */
    private static void fillCategories(Result r, List<Movement> inPeriod) {
        Map<String, Long> byCat = new LinkedHashMap<>();
        for (Movement m : inPeriod) {
            Long prev = byCat.get(m.category);
            byCat.put(m.category, (prev == null ? 0 : prev) + m.amount);
        }
        List<Map.Entry<String, Long>> entries = new ArrayList<>(byCat.entrySet());
        Collections.sort(entries, (a, b) -> Long.compare(b.getValue(), a.getValue()));
        long rest = 0;
        for (int i = 0; i < entries.size(); i++) {
            Map.Entry<String, Long> e = entries.get(i);
            if (entries.size() > MAX_CATEGORIES && i >= MAX_CATEGORIES - 1) {
                rest += e.getValue();
            } else {
                r.categories.add(new CategoryShare(e.getKey(), e.getValue(), percent(e.getValue(), r.total)));
            }
        }
        if (rest > 0) r.categories.add(new CategoryShare("Otras", rest, percent(rest, r.total)));
    }

    /** "↑ 29 % más que la semana anterior ($52.300)" */
    static String compare(long current, long previous, String reference) {
        if (previous <= 0) {
            return current > 0 ? "Sin gastos registrados " + reference : "Sin gastos " + reference + " ni en este periodo";
        }
        long diff = current - previous;
        int pct = (int) Math.round(Math.abs(diff) * 100.0 / previous);
        String prevText = " (" + Money.format(previous) + ")";
        if (pct == 0) return "Igual que " + reference + prevText;
        return diff > 0
                ? "↑ " + pct + " % más que " + reference + prevText
                : "↓ " + pct + " % menos que " + reference + prevText;
    }

    /** "del 17 al 23 de noviembre" o "del 30 de noviembre al 6 de diciembre" */
    static String weekRange(Calendar start, Calendar end) {
        int d1 = start.get(Calendar.DAY_OF_MONTH);
        int d2 = end.get(Calendar.DAY_OF_MONTH);
        int m1 = start.get(Calendar.MONTH);
        int m2 = end.get(Calendar.MONTH);
        if (m1 == m2) return "del " + d1 + " al " + d2 + " de " + MESES[m2];
        return "del " + d1 + " de " + MESES[m1] + " al " + d2 + " de " + MESES[m2];
    }

    static Calendar startOfWeek(Calendar today) {
        Calendar c = (Calendar) today.clone();
        int offset = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7; // lunes = 0 ... domingo = 6
        c.add(Calendar.DAY_OF_MONTH, -offset);
        return c;
    }

    private static List<Movement> between(List<Movement> list, String fromIso, String toIso) {
        List<Movement> out = new ArrayList<>();
        for (Movement m : list) {
            if (m.date != null && m.date.compareTo(fromIso) >= 0 && m.date.compareTo(toIso) <= 0) out.add(m);
        }
        return out;
    }

    private static List<Movement> inMonth(List<Movement> list, int year, int month0) {
        String prefix = String.format(Locale.US, "%04d-%02d", year, month0 + 1);
        List<Movement> out = new ArrayList<>();
        for (Movement m : list) if (m.date != null && m.date.startsWith(prefix)) out.add(m);
        return out;
    }

    private static long sum(List<Movement> list) {
        long s = 0;
        for (Movement m : list) s += m.amount;
        return s;
    }

    private static int percent(long part, long total) {
        return total <= 0 ? 0 : (int) Math.round(part * 100.0 / total);
    }

    private static String iso(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d",
                c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    private static String capitalize(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
