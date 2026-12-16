/** Formato de pesos chilenos: $612.350, −$32.480, +$60.000 */
export const MINUS = '−';

export function group(value: number): string {
  return Math.trunc(Math.abs(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatMoney(amount: number): string {
  return (amount < 0 ? MINUS : '') + '$' + group(amount);
}

/** Con signo explícito: + para ingresos, − para gastos. */
export function signedMoney(amount: number): string {
  return (amount < 0 ? MINUS : '+') + '$' + group(amount);
}

/** Convierte "$18.940", "18940", "18,940" en 18940. Devuelve -1 si no hay dígitos. */
export function parseMoney(text: string | null | undefined): number {
  if (!text) return -1;
  const digits = text.replace(/[^0-9]/g, '');
  if (digits.length === 0 || digits.length > 12) return -1;
  return Number(digits);
}
