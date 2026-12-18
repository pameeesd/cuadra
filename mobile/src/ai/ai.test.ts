import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allAbove } from '../model/types';
import { displayToIso, isoToDisplay, longLabel, shortLabel } from '../util/dates';
import { formatMoney, parseMoney, signedMoney } from '../util/money';
import { analyzeReceipt } from './receiptAnalyzer';
import { parseReceipt } from './ruleBasedParser';

const BOLETA = `SUPERMERCADO EL TREBOL
RUT 76.123.456-7
BOLETA ELECTRONICA N° 8812
Fecha: 23/11/2026
Leche 2 x $1.990
SUBTOTAL $30.490
TOTAL $32.480`;

test('dinero: formato y lectura', () => {
  assert.equal(formatMoney(612350), '$612.350');
  assert.equal(formatMoney(-32480), '−$32.480');
  assert.equal(signedMoney(60000), '+$60.000');
  assert.equal(signedMoney(-14990), '−$14.990');
  assert.equal(parseMoney('$18.940'), 18940);
  assert.equal(parseMoney('abc'), -1);
});

test('fechas: ida y vuelta', () => {
  assert.equal(isoToDisplay('2026-11-23'), '23-11-2026');
  assert.equal(displayToIso('23/11/26'), '2026-11-23');
  assert.equal(displayToIso('31-02-2026'), null);
  assert.equal(shortLabel('2026-11-23'), '23 nov');
  assert.equal(longLabel('2026-09-05'), '5 sept 2026');
});

test('reglas locales leen una boleta completa con confianza alta', () => {
  const r = parseReceipt(BOLETA, 'GASTO');
  assert.equal(r.amount, 32480);
  assert.equal(r.confAmount, 92);
  assert.equal(r.date, '2026-11-23');
  assert.equal(r.merchant, 'Supermercado El Trebol');
  assert.equal(r.category, 'Alimentación');
  assert.ok(allAbove(r, 80));
});

test('reglas locales: monto con dígito dudoso baja la confianza', () => {
  const r = parseReceipt('FERRETERIA SAN JOSE\n23-11-2026\nTOTAL $18.9?0', 'GASTO');
  assert.equal(r.amount, 18900);
  assert.ok(r.confAmount < 80);
  assert.equal(r.category, 'Hogar');
  assert.equal(allAbove(r, 80), false);
});

test('reglas locales: ingreso por transferencia', () => {
  const r = parseReceipt('Comprobante de transferencia\nMonto transferido $60.000\n15/11/2026', 'INGRESO');
  assert.equal(r.amount, 60000);
  assert.equal(r.merchant, 'Abono por transferencia');
  assert.equal(r.category, 'Abono por transferencia');
});

test('analizador: interpreta el texto del OCR con las reglas locales', async () => {
  const r = await analyzeReceipt('file://x.jpg', 'GASTO', async () => BOLETA);
  assert.equal(r.engine, 'Reglas locales');
  assert.equal(r.amount, 32480);
});

test('analizador: avisa si el OCR no encontró texto', async () => {
  await assert.rejects(() => analyzeReceipt('file://x.jpg', 'GASTO', async () => ' '), /no se encontró texto/);
});

const merchantOf = (header: string) => {
  const r = parseReceipt(`${header}\nFecha: 23/11/2026\nTOTAL $32.480`, 'GASTO');
  return [r.merchant, r.confMerchant];
};
const RUT = 'RUT 76.123.456-7';

test('comercio: ignora saludos y direcciones antes del nombre', () => {
  assert.deepEqual(merchantOf(`GRACIAS POR SU COMPRA\nSUPERMERCADO EL TREBOL\n${RUT}`), ['Supermercado El Trebol', 82]);
  assert.deepEqual(merchantOf(`AV. LOS LEONES\nSUPERMERCADO EL TREBOL\n${RUT}`), ['Supermercado El Trebol', 82]);
  assert.deepEqual(merchantOf(`SUPERMERCADO EL TREBOL\nAV. LOS LEONES\n${RUT}`), ['Supermercado El Trebol', 82]);
});

test('comercio: con varias líneas posibles toma la más cercana al RUT y pide revisar', () => {
  assert.deepEqual(merchantOf(`PAN MOLDE INTEGRAL\nSUPERMERCADO EL TREBOL\n${RUT}`), ['Supermercado El Trebol', 60]);
  assert.deepEqual(merchantOf(`SUPBRMFRC\nSUPERMERCADO EL TREBOL\n${RUT}`), ['Supermercado El Trebol', 60]);
});

test('comercio: boleta de Servipag con texto del reverso pegado al nombre', () => {
  assert.deepEqual(merchantOf('SASIASL SERVIPAG\nComprobante de Pago'), ['Servipag', 60]);
  assert.deepEqual(merchantOf('SERVIPAG\nComprobante de Pago'), ['Servipag', 82]);
});

test('comercio: sin un RUT que lo respalde, pide revisar', () => {
  assert.deepEqual(merchantOf('PAN MOLDE INTEGRAL'), ['Pan Molde Integral', 60]);
  assert.deepEqual(merchantOf(`${RUT}\nSUPERMERCADO EL TREBOL`), ['Supermercado El Trebol', 60]);
});

test('categoría: un pago en Servipag sin más pistas se propone como servicio básico, a revisar', () => {
  const r = parseReceipt('SERVIPAG\nComprobante de Pago\n43300 Aqu4s San Borja (Caja)', 'GASTO');
  assert.deepEqual([r.category, r.confCategory], ['Servicios básicos', 60]);
  // una palabra clave más específica sigue mandando
  assert.equal(parseReceipt('SERVIPAG\nPago de peaje', 'GASTO').category, 'Transporte');
});

test('monto: sin la palabra Total, el mismo monto leído dos veces se sigue revisando (un precio y su subtotal también se repiten)', () => {
  const r = parseReceipt('SERVIPAG\nMonto Pagado\n$57.710\nNum.Servicios: 1 T0ta1: $57.710', 'GASTO');
  assert.deepEqual([r.amount, r.confAmount], [57710, 62]);
});

test('monto: sin la palabra Total, un monto leído una sola vez se sigue revisando', () => {
  const r = parseReceipt('SERVIPAG\nServicio $57.710\nComision $300', 'GASTO');
  assert.deepEqual([r.amount, r.confAmount], [57710, 62]);
});

test('monto: seis o más dígitos sin punto de miles se revisan aunque diga Total', () => {
  const r = parseReceipt('SERVIPAG\nNum,Servicios: I Total: $571710', 'GASTO');
  assert.equal(r.amount, 571710);
  assert.ok(r.confAmount < 80);
  // con punto de miles, o con menos dígitos, sigue igual
  assert.equal(parseReceipt('TOTAL $571.710', 'GASTO').confAmount, 92);
  assert.equal(parseReceipt('TOTAL A PAGAR : 84800', 'GASTO').confAmount, 92);
});
