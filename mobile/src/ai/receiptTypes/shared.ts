import { fold } from '../../model/categories';

/** Montos escritos con punto de miles ("31.990"), como números. Deja fuera los RUT ("12.345.678-9"). */
export function dottedAmounts(line: string): number[] {
  return [...line.matchAll(/(?<![\d.,])\d{1,3}(?:\.\d{3})+(?!\d|\.\d|\s?-\s?[\dkK])/g)].map((m) => Number(m[0].replace(/\./g, '')));
}

/**
 * Números de 3 a 7 cifras, con o sin punto de miles ("31.990", "5880", "2300 CLP"). Deja fuera los RUT
 * ("11222333-4") y los códigos largos. Muchas boletas imprimen los precios sin punto de miles.
 */
export function plainAmounts(line: string): number[] {
  return [...line.matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d{3,7})(?!\d|\.\d|,\d|\s?-\s?[\dkK])/g)].map((m) => Number(m[1].replace(/\./g, '')));
}

function numbersIn(lines: string[]): Set<number> {
  return new Set(lines.flatMap(plainAmounts));
}

/**
 * Neto × 1,19 = total. Sirve cuando el IVA se leyó mal ("$l50"). Solo si la boleta dice Neto e IVA, para no
 * confundir dos precios cualquiera que casualmente cumplan la cuenta.
 */
export function totalFromNet(lines: string[]): number | null {
  const text = lines.map(fold).join('\n');
  if (!/\bneto\b/.test(text) || !/\biva\b/.test(text)) return null;
  const values = numbersIn(lines);
  let best: number | null = null;
  for (const net of values) {
    if (net < 500) continue;
    for (const total of values) {
      if (total > net && Math.abs(total - Math.round(net * 1.19)) <= 1 && (best === null || total > best)) best = total;
    }
  }
  return best;
}

/** Venta + propina (10 %) = total, como en los comprobantes de Mercado Pago. Solo si dice "propina". */
export function totalMatchingTip(lines: string[]): number | null {
  if (!lines.some((l) => /propina/.test(fold(l)))) return null;
  const values = numbersIn(lines);
  let best: number | null = null;
  for (const sale of values) {
    if (sale < 1000) continue;
    for (const tip of values) {
      if (Math.abs(tip - Math.round(sale * 0.1)) > 1) continue;
      for (const total of values) {
        if (Math.abs(total - sale - tip) <= 1 && total > sale && (best === null || total > best)) best = total;
      }
    }
  }
  return best;
}

/** Busca el primer nombre de la lista que aparezca como palabra completa en alguna línea. */
export function findKnownName(lines: string[], names: Record<string, string>): { name: string; line: number } | null {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  for (let i = 0; i < nonEmpty.length; i++) {
    const f = fold(nonEmpty[i]);
    for (const [key, name] of Object.entries(names)) {
      if (new RegExp(`\\b${key}\\b`).test(f)) return { name, line: i };
    }
  }
  return null;
}

/**
 * En Chile el total es neto + IVA (19 %). Si entre los números leídos hay tres que cumplen eso,
 * el mayor es el total, sin importar en qué orden haya entregado el OCR las columnas.
 */
export function totalMatchingIva(lines: string[]): number | null {
  const values = numbersIn(lines);
  let best: number | null = null;
  for (const net of values) {
    if (net < 500) continue;
    for (const iva of values) {
      if (Math.abs(iva - Math.round(net * 0.19)) > 2) continue;
      for (const total of values) {
        if (Math.abs(total - net - iva) <= 1 && (best === null || total > best)) best = total;
      }
    }
  }
  return best;
}
