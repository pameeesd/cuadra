import { categoriesFor, normalizeCategory } from '../model/categories';
import { emptyAiResult, type AiResult, type MovementType } from '../model/types';
import { isValid, iso, todayIso } from '../util/dates';
import { GEMINI_API_KEY, GEMINI_MODEL } from './config';

/**
 * IA 2: modelo de lenguaje (Gemini) que interpreta el texto del OCR.
 * Entra: texto leído de la boleta. Sale: comercio, fecha, monto, categoría y confianza por campo.
 */
export const ENGINE = 'Gemini';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent';

export async function interpretWithGemini(ocrText: string, type: MovementType): Promise<AiResult> {
  const body = {
    contents: [{ role: 'user', parts: [{ text: buildPrompt(ocrText, type) }] }],
    generationConfig: { responseMimeType: 'application/json' },
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  let res: Response;
  try {
    res = await fetch(ENDPOINT.replace('%s', GEMINI_MODEL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const raw = await res.text();
  if (!res.ok) throw new Error(`Gemini respondió ${res.status}: ${shorten(raw)}`);
  const text: string = JSON.parse(raw).candidates[0].content.parts[0].text;
  return toResult(extractJson(text), ocrText, type);
}

export function buildPrompt(ocrText: string, type: MovementType): string {
  const kind =
    type === 'GASTO'
      ? 'una boleta o comprobante de GASTO'
      : 'un comprobante de INGRESO (abono o transferencia recibida)';
  return (
    'Eres el lector de comprobantes de una app chilena de finanzas personales.\n' +
    `Recibes el texto que un OCR leyó de ${kind}. El texto puede tener errores de lectura.\n` +
    'Extrae los campos y responde SOLO un objeto JSON con esta forma:\n' +
    '{"comercio": string, "fecha": "aaaa-mm-dd", "monto": entero en pesos sin puntos,' +
    ' "monto_leido": el texto tal como aparece en la boleta,' +
    ' "categoria": string, "confianza": {"comercio": 0-100, "fecha": 0-100, "monto": 0-100, "categoria": 0-100}}\n' +
    'Reglas:\n' +
    '- monto es el TOTAL pagado (o el monto transferido), no el subtotal, el IVA ni el vuelto.\n' +
    '- En Chile el punto separa miles: "$32.480" es 32480.\n' +
    `- categoria debe ser exactamente una de: [${categoriesFor(type).join(', ')}].\n` +
    '- comercio es el nombre del local o de quien envía el dinero, con mayúscula inicial.\n' +
    '- Si un dato no aparece o es ambiguo, da tu mejor estimación y una confianza baja (menos de 60).\n' +
    '- Sé honesto con la confianza: si hay dígitos ilegibles en el monto, su confianza debe ser menor a 80.\n\n' +
    `Texto del OCR:\n"""\n${ocrText}\n"""`
  );
}

interface GeminiJson {
  comercio?: unknown;
  fecha?: unknown;
  monto?: unknown;
  monto_leido?: unknown;
  categoria?: unknown;
  confianza?: Record<string, unknown>;
}

export function toResult(j: GeminiJson, ocrText: string, type: MovementType): AiResult {
  const r = emptyAiResult(type);
  r.engine = ENGINE;
  r.ocrText = ocrText;
  const c = j.confianza ?? {};
  const conf = (key: string, fallback: number) => clamp(toInt(c[key], fallback));

  r.merchant = asString(j.comercio).trim();
  r.confMerchant = r.merchant === '' ? 0 : conf('comercio', 50);

  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asString(j.fecha));
  if (m && isValid(Number(m[1]), Number(m[2]), Number(m[3]))) {
    r.date = iso(Number(m[1]), Number(m[2]), Number(m[3]));
    r.confDate = conf('fecha', 50);
  } else {
    r.date = todayIso();
    r.confDate = Math.min(30, conf('fecha', 30));
  }

  r.amount = Math.max(0, Math.trunc(Number(j.monto) || 0));
  r.amountRaw = asString(j.monto_leido);
  r.confAmount = r.amount > 0 ? conf('monto', 50) : 0;
  // Validación: si los dígitos del monto no aparecen en el texto del OCR, no se confía del todo.
  if (r.amount > 0) {
    const digits = ocrText.replace(/[^0-9]/g, '');
    if (!digits.includes(String(r.amount))) r.confAmount = Math.min(r.confAmount, 60);
  }

  const cat = asString(j.categoria);
  r.category = normalizeCategory(cat, type);
  r.confCategory = conf('categoria', 50);
  if (r.category.toLowerCase() !== cat.trim().toLowerCase()) r.confCategory = Math.min(r.confCategory, 60);
  return r;
}

/** Acepta el JSON aunque venga envuelto en ```json ... ```. */
export function extractJson(text: string): GeminiJson {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Respuesta de Gemini sin JSON');
  return JSON.parse(text.substring(start, end + 1)) as GeminiJson;
}

const asString = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const toInt = (v: unknown, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};
const clamp = (v: number): number => Math.max(0, Math.min(100, v));
const shorten = (s: string): string => (s.length > 200 ? s.substring(0, 200) + '…' : s);
