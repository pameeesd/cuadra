package cl.inacap.gastoia.ai;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import cl.inacap.gastoia.BuildConfig;
import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.Categories;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.util.Dates;

/**
 * IA 2: modelo de lenguaje (Gemini) que interpreta el texto del OCR.
 * Entra: texto leído de la boleta. Sale: comercio, fecha, monto, categoría y confianza por campo.
 */
public final class GeminiClient {
    private GeminiClient() {}

    public static final String ENGINE = "Gemini";
    private static final String ENDPOINT =
            "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent";

    /** Bloquea hasta recibir respuesta: llamar fuera del hilo principal. */
    public static AiResult interpret(String ocrText, MovementType type) throws Exception {
        JSONObject body = new JSONObject()
                .put("contents", new JSONArray().put(new JSONObject()
                        .put("role", "user")
                        .put("parts", new JSONArray().put(new JSONObject().put("text", prompt(ocrText, type))))))
                .put("generationConfig", new JSONObject().put("responseMimeType", "application/json"));

        URL url = new URL(String.format(ENDPOINT, BuildConfig.GEMINI_MODEL));
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        conn.setRequestProperty("x-goog-api-key", BuildConfig.GEMINI_API_KEY);
        try (OutputStream out = conn.getOutputStream()) {
            out.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int code = conn.getResponseCode();
        String response = readAll(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
        conn.disconnect();
        if (code >= 400) throw new IllegalStateException("Gemini respondió " + code + ": " + shorten(response));

        String text = new JSONObject(response)
                .getJSONArray("candidates").getJSONObject(0)
                .getJSONObject("content").getJSONArray("parts").getJSONObject(0)
                .getString("text");
        return toResult(extractJson(text), ocrText, type);
    }

    static String prompt(String ocrText, MovementType type) {
        String kind = type == MovementType.GASTO ? "una boleta o comprobante de GASTO" : "un comprobante de INGRESO (abono o transferencia recibida)";
        return "Eres el lector de comprobantes de una app chilena de finanzas personales.\n"
                + "Recibes el texto que un OCR leyó de " + kind + ". El texto puede tener errores de lectura.\n"
                + "Extrae los campos y responde SOLO un objeto JSON con esta forma:\n"
                + "{\"comercio\": string, \"fecha\": \"aaaa-mm-dd\", \"monto\": entero en pesos sin puntos,"
                + " \"monto_leido\": el texto tal como aparece en la boleta,"
                + " \"categoria\": string, \"confianza\": {\"comercio\": 0-100, \"fecha\": 0-100, \"monto\": 0-100, \"categoria\": 0-100}}\n"
                + "Reglas:\n"
                + "- monto es el TOTAL pagado (o el monto transferido), no el subtotal, el IVA ni el vuelto.\n"
                + "- En Chile el punto separa miles: \"$32.480\" es 32480.\n"
                + "- categoria debe ser exactamente una de: " + Categories.forType(type) + ".\n"
                + "- comercio es el nombre del local o de quien envía el dinero, con mayúscula inicial.\n"
                + "- Si un dato no aparece o es ambiguo, da tu mejor estimación y una confianza baja (menos de 60).\n"
                + "- Sé honesto con la confianza: si hay dígitos ilegibles en el monto, su confianza debe ser menor a 80.\n\n"
                + "Texto del OCR:\n\"\"\"\n" + ocrText + "\n\"\"\"";
    }

    static AiResult toResult(JSONObject j, String ocrText, MovementType type) {
        AiResult r = new AiResult();
        r.type = type;
        r.engine = ENGINE;
        r.ocrText = ocrText;
        JSONObject c = j.optJSONObject("confianza");
        if (c == null) c = new JSONObject();

        r.merchant = j.optString("comercio", "").trim();
        r.confMerchant = clamp(c.optInt("comercio", 50));
        if (r.merchant.isEmpty()) r.confMerchant = 0;

        String iso = j.optString("fecha", "");
        int[] p = parseIso(iso);
        if (p != null && Dates.isValid(p[0], p[1], p[2])) {
            r.date = Dates.iso(p[0], p[1], p[2]);
            r.confDate = clamp(c.optInt("fecha", 50));
        } else {
            r.date = Dates.todayIso();
            r.confDate = Math.min(30, clamp(c.optInt("fecha", 30)));
        }

        r.amount = Math.max(0, j.optLong("monto", 0));
        r.amountRaw = j.optString("monto_leido", "");
        r.confAmount = r.amount > 0 ? clamp(c.optInt("monto", 50)) : 0;
        // Validación: si los dígitos del monto no aparecen en el texto del OCR, no se confía del todo.
        if (r.amount > 0) {
            String digits = ocrText.replaceAll("[^0-9]", "");
            if (!digits.contains(Long.toString(r.amount))) r.confAmount = Math.min(r.confAmount, 60);
        }

        String cat = j.optString("categoria", "");
        r.category = Categories.normalize(cat, type);
        r.confCategory = clamp(c.optInt("categoria", 50));
        if (!r.category.equalsIgnoreCase(cat.trim())) r.confCategory = Math.min(r.confCategory, 60);
        return r;
    }

    /** Acepta el JSON aunque venga envuelto en ```json ... ```. */
    static JSONObject extractJson(String text) throws Exception {
        int start = text.indexOf('{');
        int end = text.lastIndexOf('}');
        if (start < 0 || end <= start) throw new IllegalStateException("Respuesta de Gemini sin JSON");
        return new JSONObject(text.substring(start, end + 1));
    }

    private static int[] parseIso(String iso) {
        if (iso == null || !iso.matches("\\d{4}-\\d{2}-\\d{2}")) return null;
        return new int[]{Integer.parseInt(iso.substring(0, 4)),
                Integer.parseInt(iso.substring(5, 7)), Integer.parseInt(iso.substring(8, 10))};
    }

    private static int clamp(int v) {
        return Math.max(0, Math.min(100, v));
    }

    private static String readAll(InputStream in) throws Exception {
        if (in == null) return "";
        StringBuilder sb = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) sb.append(line).append('\n');
        }
        return sb.toString();
    }

    private static String shorten(String s) {
        return s.length() > 200 ? s.substring(0, 200) + "…" : s;
    }
}
