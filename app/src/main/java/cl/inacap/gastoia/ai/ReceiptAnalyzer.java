package cl.inacap.gastoia.ai;

import android.content.Context;
import android.net.Uri;
import android.util.Log;

import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.MovementType;

/**
 * Paso "Interviene la IA · Lee y clasifica" del diagrama de flujo.
 * 1) OCR con ML Kit lee el texto de la foto.
 * 2) Gemini interpreta los campos y propone la categoría (si hay clave y conexión);
 *    si no, se usan reglas locales para que la app siga funcionando.
 */
public final class ReceiptAnalyzer {
    private ReceiptAnalyzer() {}

    private static final String TAG = "ReceiptAnalyzer";

    /** Bloquea: llamar fuera del hilo principal. */
    public static AiResult analyze(Context context, Uri image, MovementType type) throws Exception {
        String text = OcrEngine.read(context, image);
        if (text == null || text.trim().length() < 4) {
            throw new IllegalStateException("no se encontró texto. Intenta con mejor luz y la boleta completa.");
        }
        if (AiConfig.hasGeminiKey()) {
            try {
                return GeminiClient.interpret(text, type);
            } catch (Exception e) {
                Log.w(TAG, "Gemini no disponible, se usan reglas locales", e);
                AiResult r = RuleBasedParser.parse(text, type);
                r.engine = RuleBasedParser.ENGINE + " (Gemini sin conexión)";
                return r;
            }
        }
        return RuleBasedParser.parse(text, type);
    }
}
