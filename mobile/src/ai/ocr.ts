import CuadraOcr from '../../modules/cuadra-ocr';

/**
 * Visión por computador con OCR (Google ML Kit, corre en el celular, sin internet).
 * Entra: foto de la boleta. Sale: el texto leído.
 * Usa el módulo nativo propio `modules/cuadra-ocr`, por eso necesita la app compilada (no funciona en Expo Go).
 */
export async function readReceiptText(imageUri: string): Promise<string> {
  const text = (await CuadraOcr.recognize(imageUri)) ?? '';
  return text;
}
