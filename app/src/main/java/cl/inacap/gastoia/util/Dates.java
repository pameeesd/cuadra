package cl.inacap.gastoia.util;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Fechas: se guardan como aaaa-mm-dd y se muestran como dd-mm-aaaa o "23 nov". */
public final class Dates {
    private Dates() {}

    private static final String[] MESES = {"ene", "feb", "mar", "abr", "may", "jun",
            "jul", "ago", "sept", "oct", "nov", "dic"};
    private static final String[] MESES_LARGOS = {"Enero", "Febrero", "Marzo", "Abril", "Mayo",
            "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"};

    public static String todayIso() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    /** "2026-11-23" → "23-11-2026" */
    public static String isoToDisplay(String iso) {
        if (iso == null || iso.length() < 10) return "";
        return iso.substring(8, 10) + "-" + iso.substring(5, 7) + "-" + iso.substring(0, 4);
    }

    /** "23-11-2026" o "23/11/26" → "2026-11-23". Devuelve null si no es válida. */
    public static String displayToIso(String text) {
        if (text == null) return null;
        String t = text.trim().replace('/', '-').replace('.', '-');
        String[] p = t.split("-");
        if (p.length != 3) return null;
        try {
            int d = Integer.parseInt(p[0].trim());
            int m = Integer.parseInt(p[1].trim());
            int y = Integer.parseInt(p[2].trim());
            if (y < 100) y += 2000;
            return isValid(y, m, d) ? String.format(Locale.US, "%04d-%02d-%02d", y, m, d) : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static boolean isValid(int y, int m, int d) {
        if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return false;
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setLenient(false);
        try {
            f.parse(String.format(Locale.US, "%04d-%02d-%02d", y, m, d));
            return true;
        } catch (ParseException e) {
            return false;
        }
    }

    /** "2026-11-23" → "23 nov" */
    public static String shortLabel(String iso) {
        if (iso == null || iso.length() < 10) return "";
        int d = Integer.parseInt(iso.substring(8, 10));
        int m = Integer.parseInt(iso.substring(5, 7));
        return d + " " + MESES[m - 1];
    }

    /** "2026-11-23" → "23 nov 2026" */
    public static String longLabel(String iso) {
        if (iso == null || iso.length() < 10) return "";
        return shortLabel(iso) + " " + iso.substring(0, 4);
    }

    /** "2026-11-23" → "Noviembre 2026" */
    public static String monthTitle(String iso) {
        if (iso == null || iso.length() < 7) return "";
        int m = Integer.parseInt(iso.substring(5, 7));
        return MESES_LARGOS[m - 1] + " " + iso.substring(0, 4);
    }

    /** "2026-11" del mes actual. */
    public static String currentMonthPrefix() {
        return todayIso().substring(0, 7);
    }

    public static int[] ymd(String iso) {
        Calendar c = Calendar.getInstance();
        if (iso != null && iso.length() >= 10) {
            return new int[]{Integer.parseInt(iso.substring(0, 4)),
                    Integer.parseInt(iso.substring(5, 7)),
                    Integer.parseInt(iso.substring(8, 10))};
        }
        return new int[]{c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)};
    }

    public static String iso(int y, int m, int d) {
        return String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
    }
}
