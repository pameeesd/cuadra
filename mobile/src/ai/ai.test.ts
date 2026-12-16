import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allAbove } from '../model/types';
import { displayToIso, isoToDisplay, longLabel, shortLabel } from '../util/dates';
import { formatMoney, parseMoney, signedMoney } from '../util/money';
import { buildPrompt, extractJson, toResult } from './gemini';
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

test('Gemini: interpreta el JSON y valida el monto contra el OCR', () => {
  const json = extractJson('```json\n{"comercio":"Farmacia Central","fecha":"2026-11-20","monto":14990,"monto_leido":"$14.990","categoria":"salud","confianza":{"comercio":95,"fecha":90,"monto":97,"categoria":92}}\n```');
  const r = toResult(json, 'FARMACIA CENTRAL\nTOTAL $14.990\n20/11/2026', 'GASTO');
  assert.equal(r.amount, 14990);
  assert.equal(r.category, 'Salud');
  assert.equal(r.confAmount, 97);
  assert.equal(r.engine, 'Gemini');
  // el monto no aparece en el texto del OCR → confianza limitada a 60
  const dudoso = toResult(json, 'FARMACIA CENTRAL\nTOTAL $14.9', 'GASTO');
  assert.equal(dudoso.confAmount, 60);
});

test('Gemini: categoría inventada y fecha inválida bajan la confianza', () => {
  const r = toResult(
    { comercio: 'X', fecha: '2026-13-40', monto: 1000, categoria: 'Mascotas', confianza: { fecha: 99, categoria: 99 } },
    'X 1000',
    'GASTO',
  );
  assert.equal(r.category, 'Otros gastos');
  assert.ok(r.confCategory <= 60);
  assert.ok(r.confDate <= 30);
});

test('el prompt lista las categorías del tipo', () => {
  assert.match(buildPrompt('texto', 'INGRESO'), /Sueldo, Abono por transferencia, Otros ingresos/);
});

test('analizador: sin clave usa reglas; si Gemini falla, cae a reglas', async () => {
  const ocr = async () => BOLETA;
  const sinClave = await analyzeReceipt('file://x.jpg', 'GASTO', ocr, undefined, false);
  assert.equal(sinClave.engine, 'Reglas locales');
  const fallo = await analyzeReceipt('file://x.jpg', 'GASTO', ocr, async () => { throw new Error('sin red'); }, true);
  assert.equal(fallo.engine, 'Reglas locales (Gemini sin conexión)');
  const conGemini = await analyzeReceipt('file://x.jpg', 'GASTO', ocr, async (t, ty) => toResult({ comercio: 'A', fecha: '2026-11-23', monto: 32480, categoria: 'Alimentación', confianza: { comercio: 90, fecha: 90, monto: 90, categoria: 90 } }, t, ty), true);
  assert.equal(conGemini.engine, 'Gemini');
  await assert.rejects(() => analyzeReceipt('file://x.jpg', 'GASTO', async () => ' ', undefined, false), /no se encontró texto/);
});
