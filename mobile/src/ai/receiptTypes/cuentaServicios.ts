import { fold } from '../../model/categories';
import type { AiResult } from '../../model/types';
import { isValid, iso } from '../../util/dates';
import { dottedAmounts, findKnownName } from './shared';

const PROVIDERS: Record<string, string> = {
  wom: 'WOM',
  sepra: 'Sepra',
  cge: 'CGE',
  enel: 'Enel',
  entel: 'Entel',
  movistar: 'Movistar',
  vtr: 'VTR',
  esval: 'Esval',
  essbio: 'Essbio',
  'aguas andinas': 'Aguas Andinas',
  metrogas: 'Metrogas',
  lipigas: 'Lipigas',
  abastible: 'Abastible',
};

/** Ajusta el resultado de las reglas generales con lo que se sabe de una cuenta de luz, agua, teléfono, etc. */
export function refineCuentaServicios(lines: string[], r: AiResult): void {
  const provider = findKnownName(lines, PROVIDERS);
  if (provider) {
    r.merchant = provider.name;
    r.confMerchant = 88;
  }
  findAmountToPay(lines, r);
  findIssueDate(lines, r);
}

/**
 * El total a pagar es el mayor monto de la cuenta, dejando fuera el pago del mes anterior.
 * Normalmente está impreso más de una vez (resumen y cupón): solo así se le da confianza alta.
 */
function findAmountToPay(lines: string[], r: AiResult): void {
  const current = lines.filter((l) => !/ultimo pago|pago efectuado/.test(fold(l)));
  const all = current.flatMap(dottedAmounts);
  const withSign = current.filter((l) => l.includes('$')).flatMap(dottedAmounts);
  const candidates = withSign.length > 0 ? withSign : all;
  if (candidates.length === 0) {
    r.confAmount = Math.min(r.confAmount, 60);
    return;
  }
  const best = candidates.reduce((a, b) => Math.max(a, b));
  r.amount = best;
  r.amountRaw = '$' + best.toLocaleString('es-CL');
  r.confAmount = all.filter((v) => v === best).length >= 2 ? 85 : 60;
}

/** La fecha de emisión suele ser la primera. El OCR a veces mete un espacio dentro del día o del mes. */
function findIssueDate(lines: string[], r: AiResult): void {
  const text = lines.join('\n');
  for (const m of text.matchAll(/(?<!\d)(\d ?\d?) ?[-/.] ?(\d ?\d?) ?[-/.] ?(\d{4})(?!\d)/g)) {
    const [d, mo, y] = [m[1], m[2], m[3]].map((s) => Number(s.replace(/ /g, '')));
    if (isValid(y, mo, d)) {
      r.date = iso(y, mo, d);
      r.confDate = 85;
      break;
    }
  }
  // Las cuentas con medidor traen fechas de lectura antes que la de emisión.
  if (/lectura/.test(fold(text))) r.confDate = Math.min(r.confDate, 60);
}
