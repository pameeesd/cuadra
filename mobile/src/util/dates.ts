/** Fechas: se guardan como aaaa-mm-dd y se muestran como dd-mm-aaaa o "23 nov". */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

export function iso(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** Fecha de un objeto Date (hora local) como aaaa-mm-dd. */
export function toIso(date: Date): string {
  return iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function todayIso(): string {
  return toIso(new Date());
}

export function isValid(y: number, m: number, d: number): boolean {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

const MESES_LARGOS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/** "2026-11-23" → "Noviembre 2026" */
export function monthTitle(value: string | null | undefined): string {
  if (!value || value.length < 7) return '';
  return `${MESES_LARGOS[Number(value.substring(5, 7)) - 1]} ${value.substring(0, 4)}`;
}

/** "2026-11" del mes actual. */
export function currentMonthPrefix(): string {
  return todayIso().substring(0, 7);
}

/** "2026-11-23" → "23-11-2026" */
export function isoToDisplay(value: string | null | undefined): string {
  if (!value || value.length < 10) return '';
  return `${value.substring(8, 10)}-${value.substring(5, 7)}-${value.substring(0, 4)}`;
}

/** "23-11-2026" o "23/11/26" → "2026-11-23". Devuelve null si no es válida. */
export function displayToIso(text: string | null | undefined): string | null {
  if (!text) return null;
  const parts = text.trim().replace(/[/.]/g, '-').split('-');
  if (parts.length !== 3) return null;
  const [d, m, yRaw] = parts.map((p) => Number.parseInt(p.trim(), 10));
  if ([d, m, yRaw].some((n) => Number.isNaN(n))) return null;
  const y = yRaw < 100 ? yRaw + 2000 : yRaw;
  return isValid(y, m, d) ? iso(y, m, d) : null;
}

/** "2026-11-23" → "23 nov" */
export function shortLabel(value: string | null | undefined): string {
  if (!value || value.length < 10) return '';
  const d = Number(value.substring(8, 10));
  const m = Number(value.substring(5, 7));
  return `${d} ${MESES[m - 1]}`;
}

/** "2026-11-23" → "23 nov 2026" */
export function longLabel(value: string | null | undefined): string {
  if (!value || value.length < 10) return '';
  return `${shortLabel(value)} ${value.substring(0, 4)}`;
}

/** [año, mes, día] de una fecha ISO, o de hoy si es inválida. */
export function ymd(value: string | null | undefined): [number, number, number] {
  if (value && value.length >= 10) {
    return [Number(value.substring(0, 4)), Number(value.substring(5, 7)), Number(value.substring(8, 10))];
  }
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()];
}
