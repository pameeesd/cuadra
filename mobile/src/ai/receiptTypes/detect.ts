/**
 * Primer paso de la lectura: decidir qué tipo de comprobante es.
 * Después, solo corren las reglas de ese tipo, así un arreglo para uno no afecta a los demás.
 */
export type ReceiptType = 'cuenta-servicios' | 'pago-cuentas' | 'voucher' | 'boleta-comercio';

/** Recibe el texto del OCR en minúsculas y sin tildes (ver `fold`). El orden de las preguntas importa. */
export function detectReceiptType(folded: string): ReceiptType {
  // Va primero: las cuentas suelen nombrar a Servipag como lugar donde se pueden pagar.
  if (/total a pagar/.test(folded) && /pagar hasta|periodo de|lectura actual|consumo/.test(folded)) {
    return 'cuenta-servicios';
  }
  if (/\b(servipag|sencillito|unired)\b/.test(folded)) return 'pago-cuentas';
  // Una boleta de tienda puede traer pegado el comprobante de la tarjeta: sigue siendo de tienda.
  const boletaElectronica = /bol(eta|\.)?\s*(exenta\s*)?electr/.test(folded);
  if (!boletaElectronica && /transbank|autorizacion/.test(folded)) return 'voucher';
  return 'boleta-comercio';
}
