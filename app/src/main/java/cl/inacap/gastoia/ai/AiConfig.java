package cl.inacap.gastoia.ai;

import cl.inacap.gastoia.BuildConfig;

public final class AiConfig {
    private AiConfig() {}

    /**
     * Umbral de confianza del diagrama de flujo: con 80 % o más en todos los campos se pasa a
     * "Revisar datos"; si algún campo queda bajo, a "Corregir datos".
     * Es un valor inicial y se ajusta con las pruebas.
     */
    public static final int CONFIDENCE_THRESHOLD = 80;

    public static boolean hasGeminiKey() {
        String k = BuildConfig.GEMINI_API_KEY;
        return k != null && !k.trim().isEmpty() && !k.startsWith("pega_aqui");
    }
}
