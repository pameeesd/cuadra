import { allAbove, type AiResult, type MovementType } from '../model/types';
import { CONFIDENCE_THRESHOLD } from './config';
import { analyzeReceipt, type OcrReader } from './receiptAnalyzer';

/**
 * Lee una foto ya preparada y decide a qué pantalla seguir. Sirve igual para una foto recién
 * tomada y para la que quedó cargada al volver atrás.
 */
export async function readPhoto(uri: string, type: MovementType, readText: OcrReader) {
  const result: AiResult = await analyzeReceipt(uri, type, readText);
  return {
    flow: { type: result.type, result, imageUri: uri, mode: 'correct' as const },
    // Decisión del diagrama: ¿confianza ≥ 80 %? Sí → Revisar datos. No → Corregir datos.
    route: allAbove(result, CONFIDENCE_THRESHOLD) ? ('/review' as const) : ('/correct' as const),
  };
}
