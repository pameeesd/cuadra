import type { MovementType } from './types';

/** Quita tildes y pasa a minúsculas, para comparar palabras. */
export function fold(s: string | null | undefined): string {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Categorías que puede proponer la IA y elegir la persona. Iguales a la tabla "categorias" de Supabase. */
export const CATEGORIAS_GASTO: readonly string[] = [
  'Alimentación',
  'Servicios básicos',
  'Salud',
  'Transporte',
  'Hogar',
  'Educación',
  'Entretenimiento',
  'Otros gastos',
];

export const CATEGORIAS_INGRESO: readonly string[] = ['Sueldo', 'Abono por transferencia', 'Otros ingresos'];

export function categoriesFor(type: MovementType): readonly string[] {
  return type === 'GASTO' ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO;
}

/** Devuelve la categoría válida más parecida, o la de "otros" del tipo. */
export function normalizeCategory(value: string | null | undefined, type: MovementType): string {
  const list = categoriesFor(type);
  const others = list[list.length - 1];
  if (value) {
    const v = fold(value);
    for (const c of list) if (fold(c) === v) return c;
    for (const c of list) if (fold(c).startsWith(v) || v.startsWith(fold(c))) return c;
    // Nombres anteriores de la app
    if (v === 'transferencia') return 'Abono por transferencia';
    if (v === 'otros' || v === 'vestuario') return others;
  }
  return others;
}
