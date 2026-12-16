import { requireNativeModule } from 'expo';

interface CuadraOcrNative {
  /** Lee el texto de una imagen (ruta o uri de archivo). */
  recognize(uri: string): Promise<string>;
}

/** Módulo nativo propio de CUADRA: OCR con Google ML Kit (solo Android, necesita la app compilada). */
export default requireNativeModule<CuadraOcrNative>('CuadraOcr');
