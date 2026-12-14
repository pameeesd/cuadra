package cl.inacap.gastoia.ai;

import android.content.Context;
import android.net.Uri;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.util.concurrent.TimeUnit;

/**
 * IA 1: visión por computador con OCR (Google ML Kit, corre en el celular, sin internet).
 * Entra: foto de la boleta. Sale: el texto leído.
 */
public final class OcrEngine {
    private OcrEngine() {}

    /** Bloquea hasta terminar: llamar fuera del hilo principal. */
    public static String read(Context context, Uri image) throws Exception {
        InputImage input = InputImage.fromFilePath(context, image);
        TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        try {
            com.google.mlkit.vision.text.Text result =
                    Tasks.await(recognizer.process(input), 30, TimeUnit.SECONDS);
            return result.getText();
        } finally {
            recognizer.close();
        }
    }
}
