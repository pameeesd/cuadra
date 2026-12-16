package expo.modules.cuadraocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * IA 1 de CUADRA: visión por computador con OCR (Google ML Kit, corre en el celular, sin internet).
 * Entra: la ruta de la foto de la boleta. Sale: el texto leído.
 */
class CuadraOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CuadraOcr")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        val image = InputImage.fromFilePath(context, Uri.parse(uri))
        recognizer.process(image)
          .addOnSuccessListener { result ->
            recognizer.close()
            promise.resolve(result.text)
          }
          .addOnFailureListener { error ->
            recognizer.close()
            promise.reject("ERR_OCR", error.message ?: "No se pudo leer el texto de la imagen", error)
          }
      } catch (error: Exception) {
        recognizer.close()
        promise.reject("ERR_OCR_IMAGE", error.message ?: "No se pudo abrir la imagen", error)
      }
    }
  }
}
