import type { AiResult, MovementType } from '../model/types';
import { hasGeminiKey } from './config';
import { interpretWithGemini } from './gemini';
import { ENGINE as RULES_ENGINE, parseReceipt } from './ruleBasedParser';

/** Función que lee el texto de una imagen (ML Kit en el celular). Se inyecta para poder probar sin celular. */
export type OcrReader = (imageUri: string) => Promise<string>;

/**
 * Paso "Interviene la IA · Lee y clasifica" del diagrama de flujo.
 * 1) OCR con ML Kit lee el texto de la foto.
 * 2) Gemini interpreta los campos y propone la categoría (si hay clave y conexión);
 *    si no, se usan reglas locales para que la app siga funcionando.
 */
export async function analyzeReceipt(
  imageUri: string,
  type: MovementType,
  readText: OcrReader,
  interpret: typeof interpretWithGemini = interpretWithGemini,
  useGemini: boolean = hasGeminiKey(),
): Promise<AiResult> {
  const text = await readText(imageUri);
  if (!text || text.trim().length < 4) {
    throw new Error('no se encontró texto. Intenta con mejor luz y la boleta completa.');
  }
  if (useGemini) {
    try {
      return await interpret(text, type);
    } catch (e) {
      console.warn('Gemini no disponible, se usan reglas locales', e);
      const r = parseReceipt(text, type);
      r.engine = `${RULES_ENGINE} (Gemini sin conexión)`;
      return r;
    }
  }
  return parseReceipt(text, type);
}
