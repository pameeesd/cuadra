import type { AiResult, MovementType } from '../model/types';
import { parseReceipt } from './ruleBasedParser';

/** Función que lee el texto de una imagen (ML Kit en el celular). Se inyecta para poder probar sin celular. */
export type OcrReader = (imageUri: string) => Promise<string>;

/**
 * Paso "Interviene la IA · Lee y clasifica" del diagrama de flujo.
 * 1) OCR con ML Kit lee el texto de la foto, en el celular.
 * 2) Las reglas de `ruleBasedParser.ts` obtienen los campos y proponen la categoría.
 */
export async function analyzeReceipt(imageUri: string, type: MovementType, readText: OcrReader): Promise<AiResult> {
  const text = await readText(imageUri);
  if (!text || text.trim().length < 4) {
    throw new Error('no se encontró texto. Intenta con mejor luz y la boleta completa.');
  }
  return parseReceipt(text, type);
}
