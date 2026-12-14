package cl.inacap.gastoia.data.remote;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import cl.inacap.gastoia.data.DataException;

/** Llamadas HTTP a Supabase (Auth y REST). Bloquean: usar siempre fuera del hilo principal. */
final class SupabaseHttp {
    private SupabaseHttp() {}

    /**
     * @param path   ruta desde la URL del proyecto, por ejemplo "/rest/v1/movimientos?select=*"
     * @param body   JSON a enviar, o null
     * @param bearer token del usuario; si es null se usa la clave anon
     * @param prefer cabecera "Prefer" de PostgREST, o null
     */
    static String request(String method, String path, String body, String bearer, String prefer) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(RemoteConfig.BASE_URL + path).openConnection();
            conn.setRequestMethod(method);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("apikey", RemoteConfig.API_KEY);
            // Con sesión se envía el token del usuario. Sin sesión (ingresar, crear cuenta) basta "apikey",
            // así funciona tanto la clave anon antigua como la nueva "publishable" (sb_publishable_...).
            if (bearer != null) conn.setRequestProperty("Authorization", "Bearer " + bearer);
            conn.setRequestProperty("Accept", "application/json");
            if (prefer != null) conn.setRequestProperty("Prefer", prefer);
            if (body != null) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = conn.getResponseCode();
            String text = read(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
            if (code >= 400) throw new DataException(errorMessage(code, text));
            return text;
        } catch (IOException e) {
            throw new DataException("No hay conexión con la base de datos. Revisa tu internet e inténtalo de nuevo.", e);
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** Traduce los errores más comunes de Supabase a mensajes para el usuario. */
    static String errorMessage(int code, String text) {
        String msg = "";
        try {
            JSONObject j = new JSONObject(text);
            msg = j.optString("error_description",
                    j.optString("msg", j.optString("message", j.optString("error", ""))));
        } catch (Exception ignored) {
            msg = text == null ? "" : text;
        }
        String m = msg.toLowerCase();
        if (m.contains("invalid login") || m.contains("invalid_grant") || m.contains("invalid credentials")) {
            return "Correo o contraseña incorrectos";
        }
        if (m.contains("email not confirmed")) {
            return "Confirma tu correo antes de ingresar (revisa tu bandeja de entrada).";
        }
        if (m.contains("already registered") || m.contains("already been registered")) {
            return "Ya existe una cuenta con ese correo";
        }
        if (m.contains("jwt expired") || code == 401) {
            return "Tu sesión expiró. Vuelve a ingresar.";
        }
        if (code == 429) return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
        return msg.isEmpty() ? "Error de la base de datos (" + code + ")" : msg;
    }

    private static String read(InputStream in) throws IOException {
        if (in == null) return "";
        StringBuilder sb = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) sb.append(line).append('\n');
        }
        return sb.toString().trim();
    }
}
