/**
 * Pruebas de las reglas generales, a partir de errores reales vistos en el celular (18-12-2026).
 * Los textos imitan el orden en que el OCR entrega las columnas, con datos inventados.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReceipt } from './ruleBasedParser';

const gasto = (texto: string) => parseReceipt(texto, 'GASTO');
const monto = (texto: string) => {
  const r = gasto(texto);
  return [r.amount, r.confAmount];
};

// ---------- Monto ----------

test('monto: "Total" en un encabezado de columnas no toma el producto de abajo', () => {
  const r = gasto('Descripcion Cantidad Precio Total\nProducto A 1 3190 3190\nProducto B 1 2690 2690');
  assert.ok(r.confAmount < 80, `confianza ${r.confAmount}`);
});

test('monto: neto + IVA sin puntos de miles (precios de supermercado en columnas)', () => {
  assert.deepEqual(monto('SUB TOTAL\nDESCUENTO\nNETO\nIVA\nTOTAL\nDEBITO\n$920\n-$92\n$696\n$132\n$828\n$828\n$920'), [828, 95]);
});

test('monto: un precio repetido con $ no sube la confianza (producto + subtotal)', () => {
  assert.deepEqual(monto('SUB TOTAL\nDESCUENTO\nNETO\nIVA\nTOTAL\nEFECTIVO\nVuelto\n$1.390\n-$400\n$832\n$158\n$990\n$1.000\n$10\n$1.390'), [990, 95]);
  assert.ok(gasto('PRODUCTO $1.390\nSUB TOTAL $1.390').confAmount < 80);
});

test('monto: neto + IVA con sufijo CLP', () => {
  assert.deepEqual(monto('Tarifa 2300 CLP\nPagado 2300 CLP\nIVA 367 CLP\nTotal neto 1933 CLP'), [2300, 95]);
});

test('monto: un RUT sin puntos nunca es un monto', () => {
  assert.deepEqual(monto('RUT 11222333-4\nGracias por su visita'), [0, 0]);
  assert.deepEqual(monto('RUT No.\n11222333-4\nTotal neto\n11222333-4'), [0, 0]);
});

test('monto: el redondeo del efectivo gana a "total venta"', () => {
  assert.deepEqual(monto('MONTO NETO : $111\nIVA : $21\nTOTAL VENTA : $132\nTOTAL A PAGAR : $130'), [130, 92]);
});

test('monto: venta + propina = total', () => {
  assert.deepEqual(monto('Total $ 21.560\nVenta $ 19.600\nPropina $ 1.960'), [21560, 95]);
});

test('monto: "Total neto" y "Total IVA" no son el total', () => {
  const r = gasto('TOTAL NETO $ 8.227\nTOTAL IVA (19%) $ 1.563\nPAGO');
  assert.ok(r.confAmount < 80, `confianza ${r.confAmount}`);
});

// ---------- Fecha ----------

test('fecha: año-mes-día (2026-12-17) se lee completa', () => {
  const r = gasto('Fecha Emision: 2026-12-17   Hora: 17:09:17');
  assert.deepEqual([r.date, r.confDate], ['2026-12-17', 92]);
});

test('fecha: dd-mm-aaaa sigue funcionando', () => {
  assert.deepEqual([gasto('Fecha: 13/12/2026').date, gasto('17-12-2026 14:29:55').date], ['2026-12-13', '2026-12-17']);
});

// ---------- Categoría ----------

test('categoría: la matrícula de un auto no es un colegio', () => {
  assert.notEqual(gasto('Estadia 01:27\nMatrícula ABCD12\nPagado 2300 CLP').category, 'Educación');
});

test('categoría: estacionamiento es transporte', () => {
  assert.equal(gasto('Adm. de Estacionamientos\nMatrícula ABCD12').category, 'Transporte');
});

// ---------- Comercio ----------

const comercio = (texto: string) => {
  const r = gasto(texto);
  return [r.merchant, r.confMerchant];
};

test('comercio: el nombre legal (SpA, S.A., Ltda) gana a las líneas de giro', () => {
  assert.deepEqual(comercio('BOLETA ELECTRONICA\nS.I.I. - SANTIAGO NORTE\nDEMO FOODS S A\nCAFETERIA CON CONSUMO,\nELABORACION DE MASAS DULCES,'), ['Demo Foods S A', 70]);
  assert.deepEqual(comercio('ORD: 133\nRUT: 11222333-4\nBOLETA ELECTRONICA\nN 233924922\nRESTAURANTES DEMO DE CHILE SPA\nGiro: Administracion y Explotacion de'), ['Restaurantes Demo De Chile Spa', 70]);
});

test('comercio: un nombre partido en dos líneas se une', () => {
  assert.deepEqual(
    comercio('BOLETA ELECTRONICA N. 0082075618\nINGENIERIA EN ELECTRONICA, COMPUTACION Y\nMEDICINA S.A.\nRUT : 11222333-4'),
    ['Ingenieria En Electronica, Computacion Y Medicina S.A.', 70],
  );
  assert.deepEqual(comercio('cafe\nVALIDO COMO BOLETA\nComercial Sol Naranja\nlimitada\n76.627.239-5'), ['Comercial Sol Naranja Limitada', 70]);
});

test('comercio: un título o una línea de giro no es un nombre', () => {
  assert.equal(gasto('Recibo\nDireccion\nRepublic Parking System Chile SA\nAdm. de Estacionamientos').merchant, 'Republic Parking System Chile Sa');
  assert.deepEqual(comercio('CAFETERIA CON CONSUMO,\nELABORACION DE MASAS DULCES,'), ['', 0]);
  assert.deepEqual(comercio('Recibo'), ['', 0]);
});

test('comercio: una marca conocida sigue ganando al nombre legal', () => {
  assert.equal(gasto('HIPERMERCADOS TOTTUS S.A.\nRUT 11222333-4\nBOLETA ELECTRONICA').merchant, 'Tottus');
});

// ---------- Lo que mostró el texto real de ML Kit (18-12-2026, datos inventados) ----------

test('fecha: año-mes-día con doble guion leído por el OCR (2026-12--17)', () => {
  assert.deepEqual([gasto('Fecha Emision: 2026-12--17').date, gasto('Fecha Emision: 2026-12--17').confDate], ['2026-12-17', 92]);
});

test('fecha: un dígito de más en el año (16/12/262) sigue siendo 2026', () => {
  const r = gasto('Fecha de emision\nTotal $ 1.800\n16/12/262 21:23:00');
  assert.deepEqual([r.date, r.confDate], ['2026-12-16', 92]);
});

test('comercio: el nombre legal también se encuentra si está más abajo en la boleta', () => {
  const relleno = Array.from({ length: 24 }, (_, i) => `LINEA DE RELLENO ${i}`).join('\n');
  assert.deepEqual(comercio(`RUT 11222333-K\nBOLETA ELECTRONICA\n${relleno}\nTIENDAS DEMO RETAIL S.A.\nCalle 123`), ['Tiendas Demo Retail S.A.', 70]);
});

test('comercio: nombres legales conocidos se muestran con el nombre de la marca', () => {
  assert.deepEqual(comercio('RUT: 11222333-4\nBOLETA ELECTRONICA\nARCOS DORADOS RESTAURANTES DE CHILE SPA'), ["McDonald's", 70]);
  assert.deepEqual(comercio('BOLETA ELECTRONICA\nR.U.T. 96.811.130-2\nFAGASE S A\nDireccion: Calle 1'), ["Dunkin'", 70]);
});

test('categoría: "Estacionamiento" partido por el OCR (Estacionam i entos) sigue siendo transporte', () => {
  assert.equal(gasto('Republ ic Parking System\nAdn. de Estacionam i entos').category, 'Transporte');
  assert.equal(gasto('Giro: SERVICIO ESTACIONAMI ENTO').category, 'Transporte');
});

test('categoría: parking y venta de bebidas', () => {
  assert.equal(gasto('Ticket\nShort Term Parking').category, 'Transporte');
  assert.equal(gasto('VENTA AL POR MENOR DE BEBIDAS\nALCOHOLICAS Y NO ALCOHOLICAS').category, 'Alimentación');
});

test('monto: neto × 1,19 = total aunque el IVA se haya leído mal ($l50) y no haya puntos de miles', () => {
  const texto = 'BOLETA ELECTRONICA\nTIENDAS DEMO S.A.\nSUB TOTAL\nNETO\nIVA\nTOTAL\nEFECTIVO\nVuelto\n$1.390\n$1.390\n-$400\n$832\n$l50\n$990\n$1.000\n$10';
  assert.deepEqual(monto(texto), [990, 90]);
});

test('monto: neto × 1,19 sin las palabras Neto e IVA no se usa (evita falsos positivos)', () => {
  const r = gasto('BOLETA ELECTRONICA\nTIENDAS DEMO S.A.\nProducto A $832\nProducto B $990');
  assert.ok(r.confAmount < 80, `confianza ${r.confAmount}`);
});

test('fecha: el saldo de puntos partido en varias líneas por el OCR no es la fecha de compra', () => {
  const r = gasto('TOTAL $\n8.994\nPUNTOS DEMO\nNOMBRE: CLIENTE\nSALDO DE\nPUNTOS al\n29-11-2026: 395\nPUNTOS POR VENCER AL 01-01-2027: 8');
  assert.equal(r.confDate, 30);
});

test('fecha: una línea con "puntos" antes de la fecha de compra no la descarta', () => {
  const r = gasto('Puntos acumulados: 12\nFecha 17-12-2026 14:30');
  assert.deepEqual([r.date, r.confDate], ['2026-12-17', 92]);
});
