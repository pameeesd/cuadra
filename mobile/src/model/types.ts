/** Tipo de movimiento: un gasto descuenta del saldo y un ingreso (abono) lo aumenta. */
export type MovementType = 'GASTO' | 'INGRESO';

/** Origen del registro. Se muestra como etiqueta en el historial. */
export type Source = 'FOTO_IA' | 'CORREGIDO' | 'MANUAL';

export const SOURCE_LABEL: Record<Source, string> = {
  FOTO_IA: 'Foto IA',
  CORREGIDO: 'Corregido',
  MANUAL: 'Manual',
};

/** Un ingreso o gasto registrado. Los montos son pesos chilenos enteros; la fecha es aaaa-mm-dd. */
export interface Movement {
  /** uuid en Supabase; texto numérico en el modo local. */
  id: string;
  userId: string;
  type: MovementType;
  merchant: string;
  category: string;
  amount: number;
  date: string;
  source: Source;
  /** Campos que entregó la IA (0 si fue manual). */
  aiFields: number;
  /** Campos que la persona cambió respecto de lo que leyó la IA. */
  correctedFields: number;
  /** Tiempo de registro en ms, desde que se abre la cámara hasta confirmar. -1 si no aplica. */
  durationMs: number;
  createdAt: number;
  /** Confianza de la IA por campo (0 a 100), o -1 si el movimiento no pasó por la IA. */
  confMerchant: number;
  confDate: number;
  confAmount: number;
  confCategory: number;
}

export interface User {
  id: string;
  email: string;
  consent: boolean;
}

/** Lo que sale de la IA: los cuatro campos y la confianza de cada uno (0 a 100). */
export interface AiResult {
  type: MovementType;
  merchant: string;
  date: string;
  amount: number;
  category: string;
  confMerchant: number;
  confDate: number;
  confAmount: number;
  confCategory: number;
  /** Texto que leyó el OCR para el monto (por ejemplo "$18.9?0"). */
  amountRaw: string;
  ocrText: string;
  /** Motor que interpretó los campos: "Gemini" o "Reglas locales". */
  engine: string;
}

export const AI_FIELDS = 4;

export function newMovement(partial: Partial<Movement> & Pick<Movement, 'userId' | 'type'>): Movement {
  return {
    id: '',
    merchant: '',
    category: '',
    amount: 0,
    date: '',
    source: 'MANUAL',
    aiFields: 0,
    correctedFields: 0,
    durationMs: -1,
    createdAt: 0,
    confMerchant: -1,
    confDate: -1,
    confAmount: -1,
    confCategory: -1,
    ...partial,
  };
}

export function emptyAiResult(type: MovementType): AiResult {
  return {
    type,
    merchant: '',
    date: '',
    amount: 0,
    category: '',
    confMerchant: 0,
    confDate: 0,
    confAmount: 0,
    confCategory: 0,
    amountRaw: '',
    ocrText: '',
    engine: '',
  };
}

export function minConfidence(r: AiResult): number {
  return Math.min(r.confMerchant, r.confDate, r.confAmount, r.confCategory);
}

export function allAbove(r: AiResult, threshold: number): boolean {
  return minConfidence(r) >= threshold;
}

/** Monto con signo: negativo para gastos. */
export function signedAmount(m: Pick<Movement, 'type' | 'amount'>): number {
  return m.type === 'GASTO' ? -m.amount : m.amount;
}
