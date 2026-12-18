import type { AiResult } from '../../model/types';
import { fold } from '../../model/categories';
import { dottedAmounts, findKnownName, totalFromNet, totalMatchingIva, totalMatchingTip } from './shared';

const BRANDS: Record<string, string> = {
  lider: 'Lider',
  unimarc: 'Unimarc',
  preunic: 'Preunic',
  maicao: 'Maicao',
  falabella: 'Falabella',
  jumbo: 'Jumbo',
  tottus: 'Tottus',
  'santa isabel': 'Santa Isabel',
  sodimac: 'Sodimac',
  'cruz verde': 'Cruz Verde',
  salcobrand: 'Salcobrand',
  copec: 'Copec',
  ripley: 'Ripley',
  'comercial d&s': 'Comercial D&S',
};

/** Razones sociales que se sabe a qué marca pertenecen. Quedan en amarillo: la marca puede no ser la del local. */
const LEGAL_NAMES: Record<string, string> = {
  'arcos dorados': "McDonald's",
  fagase: "Dunkin'",
};

/** Ajusta el resultado de las reglas generales con lo que se sabe de una boleta de tienda. */
export function refineBoletaComercio(lines: string[], r: AiResult): void {
  const brand = findKnownName(lines, BRANDS);
  if (brand) {
    r.merchant = brand.name;
    r.confMerchant = brand.line < 6 ? 88 : 70;
  } else {
    const legal = findKnownName(lines, LEGAL_NAMES);
    if (legal) {
      r.merchant = legal.name;
      r.confMerchant = 70;
    }
  }
  const exact = totalMatchingIva(lines) ?? totalMatchingTip(lines);
  const total = exact ?? totalFromNet(lines);
  // Si dice "total a pagar" con unos pesos menos, es el redondeo del efectivo (total venta $132, a pagar $130).
  const rounded = r.confAmount >= 90 && r.amount !== total && Math.abs(r.amount - (total ?? 0)) < 10;
  if (total !== null && !rounded) {
    r.amount = total;
    r.amountRaw = '$' + total.toLocaleString('es-CL');
    r.confAmount = exact !== null ? 95 : 90;
  } else if (total === null && r.confAmount < 80) {
    const repeated = repeatedSubtotal(lines);
    if (repeated !== null && repeated > r.amount) {
      r.amount = repeated;
      r.amountRaw = '$' + repeated.toLocaleString('es-CL');
      r.confAmount = 60;
    }
  }
}

/**
 * En boletas largas de supermercado los precios van sin punto de miles y solo el subtotal y el total
 * lo llevan. Si la palabra "Total" no se leyó, el mayor monto con punto que se repite es un buen candidato.
 */
function repeatedSubtotal(lines: string[]): number | null {
  if (!lines.some((l) => /sub\s?total/.test(fold(l)))) return null;
  const values = lines.flatMap(dottedAmounts);
  if (values.length === 0) return null;
  const max = values.reduce((a, b) => Math.max(a, b));
  return values.filter((v) => v === max).length >= 2 ? max : null;
}

