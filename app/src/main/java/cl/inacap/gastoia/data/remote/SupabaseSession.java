package cl.inacap.gastoia.data.remote;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import cl.inacap.gastoia.data.DataException;
import cl.inacap.gastoia.model.User;

/**
 * Sesión de Supabase Auth guardada en el celular (token de acceso y de renovación).
 * El token de acceso dura poco; se renueva solo con el token de renovación.
 */
public class SupabaseSession {
    private static final String PREFS = "supabase_sesion";

    private final SharedPreferences prefs;

    public SupabaseSession(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Guarda la respuesta de /auth/v1/token o /auth/v1/signup y devuelve el usuario. */
    synchronized User save(JSONObject auth) {
        JSONObject user = auth.optJSONObject("user");
        if (user == null) throw new DataException("Respuesta de inicio de sesión inesperada");
        long expiresAt = auth.optLong("expires_at", 0);
        if (expiresAt == 0) expiresAt = System.currentTimeMillis() / 1000 + auth.optLong("expires_in", 3600);
        prefs.edit()
                .putString("access_token", auth.optString("access_token"))
                .putString("refresh_token", auth.optString("refresh_token"))
                .putLong("expires_at", expiresAt)
                .apply();
        return saveUser(user);
    }

    /** Guarda los datos del usuario (id, correo y consentimiento de user_metadata). */
    synchronized User saveUser(JSONObject user) {
        JSONObject meta = user.optJSONObject("user_metadata");
        boolean consent = meta != null && meta.optBoolean("consent", false);
        prefs.edit()
                .putString("user_id", user.optString("id"))
                .putString("email", user.optString("email"))
                .putBoolean("consent", consent)
                .apply();
        return new User(user.optString("id"), user.optString("email"), consent);
    }

    synchronized User user() {
        String id = prefs.getString("user_id", null);
        if (id == null || prefs.getString("refresh_token", null) == null) return null;
        return new User(id, prefs.getString("email", ""), prefs.getBoolean("consent", false));
    }

    /** Token válido para las consultas; lo renueva si está por vencer. */
    synchronized String accessToken() {
        String token = prefs.getString("access_token", null);
        String refresh = prefs.getString("refresh_token", null);
        if (token == null || refresh == null) throw new DataException("Tu sesión expiró. Vuelve a ingresar.");
        long now = System.currentTimeMillis() / 1000;
        if (now < prefs.getLong("expires_at", 0) - 60) return token;
        try {
            JSONObject body = new JSONObject().put("refresh_token", refresh);
            String res = SupabaseHttp.request("POST", "/auth/v1/token?grant_type=refresh_token", body.toString(), null, null);
            save(new JSONObject(res));
            return prefs.getString("access_token", null);
        } catch (DataException e) {
            clear();
            throw new DataException("Tu sesión expiró. Vuelve a ingresar.", e);
        } catch (Exception e) {
            throw new DataException("No se pudo renovar la sesión", e);
        }
    }

    synchronized void clear() {
        prefs.edit().clear().apply();
    }
}
