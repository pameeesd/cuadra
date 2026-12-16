/**
 * Configuración de la IA. Los valores vienen de `mobile/.env` (variables EXPO_PUBLIC_*),
 * que Expo incluye en la app al compilarla. No subas ese archivo a GitHub.
 */

/**
 * Umbral de confianza del diagrama de flujo: con 80 % o más en todos los campos se pasa a
 * "Revisar datos"; si algún campo queda bajo, a "Corregir datos".
 * Es un valor inicial y se ajusta con las pruebas.
 */
export const CONFIDENCE_THRESHOLD = 80;

export const GEMINI_API_KEY: string = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
export const GEMINI_MODEL: string = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-3.5-flash-lite';

export function hasGeminiKey(): boolean {
  const k = GEMINI_API_KEY.trim();
  return k.length > 0 && !k.startsWith('pega_aqui');
}
