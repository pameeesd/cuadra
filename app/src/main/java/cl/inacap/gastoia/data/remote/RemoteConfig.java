package cl.inacap.gastoia.data.remote;

import cl.inacap.gastoia.BuildConfig;

/**
 * Conexión con Supabase (PostgreSQL + Auth). Los valores se leen de local.properties:
 *   SUPABASE_URL=https://pfojmrpmmbzhvxvcuuih.supabase.co
 *   SUPABASE_ANON_KEY=la clave pública "anon" (Project Settings → API Keys)
 * Nunca se usa la contraseña de la base ni la clave "service_role" dentro de la app.
 */
public final class RemoteConfig {
    private RemoteConfig() {}

    public static final String BASE_URL = trimSlash(BuildConfig.SUPABASE_URL);
    public static final String API_KEY = BuildConfig.SUPABASE_ANON_KEY;

    /** true cuando local.properties tiene la URL y la clave anon. */
    public static boolean isConfigured() {
        return BASE_URL.startsWith("https://") && API_KEY != null && API_KEY.trim().length() > 20
                && !API_KEY.startsWith("pega_aqui");
    }

    private static String trimSlash(String s) {
        if (s == null) return "";
        s = s.trim();
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }
}
