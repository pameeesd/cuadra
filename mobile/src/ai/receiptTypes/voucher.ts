import { fold } from '../../model/categories';
import type { AiResult } from '../../model/types';
import { looksLikeName, titleCase } from '../ruleBasedParser';
import { totalMatchingIva } from './shared';

/** Ajusta el resultado de las reglas generales con lo que se sabe de un voucher de tarjeta. */
export function refineVoucher(lines: string[], r: AiResult): void {
  // En el voucher de Transbank, el nombre del local va justo debajo de "Tarjeta de débito / crédito".
  const card = lines.findIndex((l) => /tarjeta de (debito|credito)/.test(fold(l)));
  const name = card < 0 ? undefined : lines.slice(card + 1, card + 4).map((l) => l.trim()).find(looksLikeName);
  if (name) {
    r.merchant = titleCase(name.substring(0, 40));
    r.confMerchant = 70;
  }

  // Confianza alta solo si dos señales coinciden: los números cumplen venta + IVA = total, y lo que
  // leyeron las reglas generales es ese total, o su neto o su IVA (el OCR suele separar las columnas).
  const total = totalMatchingIva(lines);
  if (total === null || r.amount <= 0) return;
  const net = Math.round(total / 1.19);
  if ([total, net, total - net].some((v) => Math.abs(v - r.amount) <= 2)) {
    r.amount = total;
    r.amountRaw = '$' + total.toLocaleString('es-CL');
    r.confAmount = 95;
  }
}
