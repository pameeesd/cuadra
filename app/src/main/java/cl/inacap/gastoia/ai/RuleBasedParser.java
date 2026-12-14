package cl.inacap.gastoia.ai;

import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Text;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.Money;

/**
 * Interpretación de respaldo cuando no hay clave de Gemini o no hay internet.
 * Busca monto, fecha, comercio y categoría en el texto del OCR con reglas simples
 * y asigna una confianza más baja cuando la regla no es segura.
 */
public final class RuleBasedParser {
    private RuleBasedParser() {}

    public static final String ENGINE = "Reglas locales";

    private static final Pattern MONEY = Pattern.compile(
            "\\$?\\s*([0-9OoIlSB]{1,3}(?:[.,][0-9OoIlSB?]{3})+|[0-9]{3,8})");
    private static final Pattern DATE_NUM = Pattern.compile(
            "(\\d{1,2})\\s*[/\\-.]\\s*(\\d{1,2})\\s*[/\\-.]\\s*(\\d{4}|\\d{2})");
    private static final Pattern DATE_TXT = Pattern.compile(
            "(\\d{1,2})\\s*(?:de\\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\\.?\\s*(?:de\\s+|del\\s+)?(\\d{4})");
    private static final String[] MESES = {"ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"};

    private static final Map<String, String> KEYWORDS = new LinkedHashMap<>();

    static {
        put("Alimentación", "supermercado", "super ", "lider", "jumbo", "unimarc", "tottus", "santa isabel",
                "acuenta", "alvi", "mayorista", "panaderia", "carniceria", "verduleria", "minimarket",
                "almacen", "restaurant", "restoran", "cafe", "sushi", "pizza", "comida", "botilleria");
        put("Salud", "farmacia", "cruz verde", "salcobrand", "ahumada", "dr. simi", "clinica",
                "consulta medica", "laboratorio", "optica", "dental", "isapre", "fonasa");
        put("Servicios básicos", "enel", "cge", "luz", "electricidad", "aguas", "esval", "essbio",
                "agua potable", "metrogas", "lipigas", "abastible", "gasco", "internet", "entel",
                "movistar", "wom", "claro", "vtr", "telefonia");
        put("Hogar", "ferreteria", "sodimac", "easy", "construmart", "imperial", "homecenter",
                "muebles", "ripley hogar", "arriendo", "condominio", "gastos comunes");
        put("Transporte", "copec", "shell", "petrobras", "aramco", "bencina", "combustible", "uber",
                "didi", "cabify", "peaje", "estacionamiento", "bip", "metro", "turbus", "pullman");
        put("Educación", "libreria", "colegio", "universidad", "inacap", "matricula", "arancel", "curso");
        put("Entretenimiento", "cine", "cinemark", "cineplanet", "netflix", "spotify", "teatro", "concierto");
    }

    private static void put(String category, String... words) {
        for (String w : words) KEYWORDS.put(w, category);
    }

    public static AiResult parse(String ocr, MovementType type) {
        AiResult r = new AiResult();
        r.type = type;
        r.ocrText = ocr == null ? "" : ocr;
        r.engine = ENGINE;
        String[] lines = r.ocrText.split("\\r?\\n");
        String folded = Text.fold(r.ocrText);

        findAmount(lines, type, r);
        findDate(folded, r);
        findMerchant(lines, folded, type, r);
        findCategory(folded, type, r);
        return r;
    }

    // ---------- Monto ----------
    private static void findAmount(String[] lines, MovementType type, AiResult r) {
        String[] labels = type == MovementType.GASTO
                ? new String[]{"total a pagar", "total"}
                : new String[]{"monto transferido", "monto", "total"};
        for (String label : labels) {
            for (int i = 0; i < lines.length; i++) {
                String f = Text.fold(lines[i]);
                if (!f.contains(label) || f.contains("subtotal") || f.contains("sub total")) continue;
                String token = lastMoney(lines[i]);
                if (token == null && i + 1 < lines.length) token = lastMoney(lines[i + 1]);
                if (token != null && setAmount(r, token, 92)) return;
            }
        }
        // Sin etiqueta "total": se toma el mayor monto con signo $, luego el mayor número.
        String best = null;
        long bestValue = -1;
        boolean withSign = false;
        for (String line : lines) {
            Matcher m = MONEY.matcher(line);
            while (m.find()) {
                boolean sign = m.group().contains("$");
                long v = Money.parse(clean(m.group(1)));
                if (v <= 0 || v > 50_000_000) continue;
                if ((sign && !withSign) || ((sign == withSign) && v > bestValue)) {
                    best = m.group(1);
                    bestValue = v;
                    withSign = sign;
                }
            }
        }
        if (best == null || !setAmount(r, best, withSign ? 62 : 45)) {
            r.amount = 0;
            r.confAmount = 0;
        }
    }

    private static String lastMoney(String line) {
        Matcher m = MONEY.matcher(line);
        String last = null;
        while (m.find()) last = m.group(1);
        return last;
    }

    /** Corrige confusiones típicas del OCR (O→0, l→1, S→5). Si hubo que corregir, baja la confianza. */
    private static boolean setAmount(AiResult r, String token, int confidence) {
        String fixed = clean(token);
        long v = Money.parse(fixed);
        if (v <= 0) return false;
        r.amount = v;
        r.amountRaw = "$" + token.trim();
        boolean doubtful = !fixed.equals(token.replace(',', '.')) || token.contains("?");
        r.confAmount = doubtful ? Math.min(confidence, 54) : confidence;
        return true;
    }

    private static String clean(String token) {
        return token.replace(',', '.')
                .replace('O', '0').replace('o', '0')
                .replace('I', '1').replace('l', '1')
                .replace('S', '5').replace('B', '8')
                .replace("?", "0");
    }

    // ---------- Fecha ----------
    private static void findDate(String folded, AiResult r) {
        Matcher m = DATE_NUM.matcher(folded);
        while (m.find()) {
            int d = Integer.parseInt(m.group(1));
            int mo = Integer.parseInt(m.group(2));
            int y = Integer.parseInt(m.group(3));
            if (y < 100) y += 2000;
            if (Dates.isValid(y, mo, d)) {
                r.date = Dates.iso(y, mo, d);
                r.confDate = 92;
                return;
            }
        }
        m = DATE_TXT.matcher(folded);
        if (m.find()) {
            int d = Integer.parseInt(m.group(1));
            int mo = indexOf(m.group(2)) + 1;
            int y = Integer.parseInt(m.group(3));
            if (mo > 0 && Dates.isValid(y, mo, d)) {
                r.date = Dates.iso(y, mo, d);
                r.confDate = 85;
                return;
            }
        }
        Calendar c = Calendar.getInstance();
        r.date = Dates.iso(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
        r.confDate = 30;
    }

    private static int indexOf(String mes) {
        for (int i = 0; i < MESES.length; i++) if (MESES[i].equals(mes)) return i;
        return -1;
    }

    // ---------- Comercio ----------
    private static final String[] SKIP = {"rut", "r.u.t", "boleta", "factura", "giro", "fecha", "s.i.i",
            "sii", "direccion", "casa matriz", "www", "electronica", "comprobante", "fono", "telefono",
            "hora", "caja", "cajero", "folio", "nro", "n°", "santiago", "comuna", "@"};

    private static void findMerchant(String[] lines, String folded, MovementType type, AiResult r) {
        if (type == MovementType.INGRESO && folded.contains("transferencia")) {
            r.merchant = "Abono por transferencia";
            r.confMerchant = 85;
            return;
        }
        int checked = 0;
        for (String raw : lines) {
            String line = raw.trim();
            if (line.isEmpty()) continue;
            if (++checked > 6) break;
            String f = Text.fold(line);
            boolean skip = false;
            for (String s : SKIP) if (f.contains(s)) { skip = true; break; }
            if (skip) continue;
            int letters = 0;
            for (char ch : line.toCharArray()) if (Character.isLetter(ch)) letters++;
            if (letters < 3 || letters < line.length() / 2) continue;
            r.merchant = titleCase(line.length() > 40 ? line.substring(0, 40) : line);
            r.confMerchant = checked <= 3 ? 82 : 60;
            return;
        }
        r.merchant = type == MovementType.GASTO ? "" : "Ingreso";
        r.confMerchant = 0;
    }

    static String titleCase(String s) {
        StringBuilder sb = new StringBuilder();
        boolean start = true;
        for (char ch : s.toLowerCase(Locale.forLanguageTag("es")).toCharArray()) {
            sb.append(start ? Character.toUpperCase(ch) : ch);
            start = Character.isWhitespace(ch) || ch == '-' || ch == '.';
        }
        return sb.toString().trim();
    }

    // ---------- Categoría ----------
    private static void findCategory(String folded, MovementType type, AiResult r) {
        if (type == MovementType.INGRESO) {
            if (folded.contains("sueldo") || folded.contains("remuneracion") || folded.contains("liquidacion")) {
                r.category = "Sueldo";
                r.confCategory = 88;
            } else if (folded.contains("transferencia")) {
                r.category = "Abono por transferencia";
                r.confCategory = 88;
            } else {
                r.category = "Otros ingresos";
                r.confCategory = 50;
            }
            return;
        }
        String text = " " + folded + " ";
        for (Map.Entry<String, String> e : KEYWORDS.entrySet()) {
            if (text.contains(e.getKey())) {
                r.category = e.getValue();
                r.confCategory = 88;
                return;
            }
        }
        r.category = "Otros gastos";
        r.confCategory = 40;
    }
}
