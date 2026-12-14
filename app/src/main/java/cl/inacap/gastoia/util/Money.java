package cl.inacap.gastoia.util;

/** Formato de pesos chilenos: $612.350, −$32.480, +$60.000 */
public final class Money {
    private Money() {}

    public static final String MINUS = "−";

    public static String format(long amount) {
        String sign = amount < 0 ? MINUS : "";
        return sign + "$" + group(Math.abs(amount));
    }

    /** Con signo explícito: + para ingresos, − para gastos. */
    public static String signed(long amount) {
        return (amount < 0 ? MINUS : "+") + "$" + group(Math.abs(amount));
    }

    public static String group(long value) {
        String s = Long.toString(value);
        StringBuilder sb = new StringBuilder();
        int count = 0;
        for (int i = s.length() - 1; i >= 0; i--) {
            sb.append(s.charAt(i));
            if (++count % 3 == 0 && i > 0) sb.append('.');
        }
        return sb.reverse().toString();
    }

    /** Convierte "$18.940", "18940", "18,940" en 18940. Devuelve -1 si no hay dígitos. */
    public static long parse(String text) {
        if (text == null) return -1;
        String digits = text.replaceAll("[^0-9]", "");
        if (digits.isEmpty() || digits.length() > 12) return -1;
        return Long.parseLong(digits);
    }
}
