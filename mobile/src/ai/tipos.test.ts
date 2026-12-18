/**
 * Pruebas por tipo de boleta. Cada bloque protege un tipo: si un arreglo para uno rompe otro,
 * falla aquí. Los textos imitan lo que entrega el OCR (columnas desordenadas) con datos inventados.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fold } from '../model/categories';
import { detectReceiptType } from './receiptTypes/detect';
import { parseReceipt } from './ruleBasedParser';

const tipo = (texto: string) => detectReceiptType(fold(texto));
const gasto = (texto: string) => parseReceipt(texto, 'GASTO');

// ---------- Detección ----------

test('tipo: cuenta de servicios', () => {
  assert.equal(tipo('WOM\nPeriodo de Consumo\nTotal a Pagar\nPagar Hasta: 21 - Julio'), 'cuenta-servicios');
  assert.equal(tipo('SEPRA\nLectura Actual\nTOTAL A PAGAR\nVencimiento'), 'cuenta-servicios');
});

test('tipo: pago de cuentas en un recaudador', () => {
  assert.equal(tipo('SERVIPAG\nComprobante de Pago\nTotal a pagar\nVencimiento'), 'pago-cuentas');
});

test('tipo: voucher de tarjeta', () => {
  assert.equal(tipo('TRANSBANK\nTARJETA DE DEBITO\nTOTAL $63.100'), 'voucher');
  assert.equal(tipo('TERMINAL 123\nCODIGO DE AUTORIZACION 521609\nTOTAL 65.370'), 'voucher');
});

test('tipo: boleta de tienda, incluso si trae pegado el comprobante de la tarjeta', () => {
  assert.equal(tipo('Lider\nBol. Electronica: 123\nTOTAL $ 11.680'), 'boleta-comercio');
  assert.equal(tipo('TIENDA\nBOLETA ELECTRONICA\nCOD AUTORIZACION: 812502\nTRANSBANK'), 'boleta-comercio');
  assert.equal(tipo('cualquier cosa sin pistas'), 'boleta-comercio');
});

// ---------- Boleta de tienda ----------

test('tienda: una marca conocida gana a la ciudad que está sobre el RUT', () => {
  const r = gasto('Lider\nSUC: CALLE FALSA 284\nLOS ANGELES\nRUT: 76.134.941-4\nBol. Electronica: 1\nTOTAL $ 11.680');
  assert.deepEqual([r.merchant, r.confMerchant], ['Lider', 88]);
});

test('tienda: una marca conocida que solo aparece al final se propone para revisar', () => {
  const r = gasto('AV. UNA CALLE\n76134941-4\nSUC: OTRA\nSANTIAGO\n8301, COMUNA\n9660 A\nBol. Electronica: 1\nBIENVENIDO A\nMI CLUB LIDER');
  assert.deepEqual([r.merchant, r.confMerchant], ['Lider', 70]);
});

test('tienda: el total es el que cuadra con neto + IVA, aunque las columnas vengan desordenadas', () => {
  const r = gasto('Bol. Electronica: 1\nTOTAL\nNETO\n$31.990\n$ 2.990\nTOTAL NETO $\nTOTAL IVA (19%) $\n26.882\n5.108\n31.990');
  assert.deepEqual([r.amount, r.confAmount], [31990, 95]);
});

test('tienda: con descuento, no se toma el precio de lista', () => {
  const r = gasto('BOLETA ELECTRONICA\nNeto:\nIVA:\nTOTAL:\nTotal\n$ 5.799\n-$ 2.799\n2.521\n479\n3.000');
  assert.deepEqual([r.amount, r.confAmount], [3000, 95]);
});

test('tienda: si nada cuadra con el IVA, se usan las reglas generales', () => {
  const r = gasto('FERRETERIA SAN JOSE\nBOLETA ELECTRONICA\n23-11-2026\nTOTAL $18.990');
  assert.deepEqual([r.amount, r.confAmount], [18990, 92]);
});

// ---------- Cuenta de servicios ----------

const cuenta = (cuerpo: string) => gasto(`Periodo de Consumo\nPagar Hasta\nTotal a Pagar\n${cuerpo}`);

test('servicios: el proveedor conocido es el comercio', () => {
  const r = cuenta('WOM SPA\nGeneral Mackenna 1369\nCentro, RM, Chile.');
  assert.deepEqual([r.merchant, r.confMerchant], ['WOM', 88]);
});

test('servicios: el último pago del mes anterior no es el monto', () => {
  const r = cuenta('6.248\n6.248\nMonto Pagado: Ultimo pago efectuado con Debito directo, por $7.748 el 24-11-2026\n$6.248');
  assert.deepEqual([r.amount, r.confAmount], [6248, 85]);
});

test('servicios: el año de "Pagar hasta" no es el monto', () => {
  const r = gasto('Periodo de Consumo\nTotal a Pagar\nPagar Hasta: 21 - Julio - 2022\n63.430\n$63.430');
  assert.deepEqual([r.amount, r.confAmount], [63430, 85]);
});

test('servicios: un total leído una sola vez se propone para revisar', () => {
  const r = cuenta('289.220\n446.860\nTOTAL A PAGAR\n736.080');
  assert.deepEqual([r.amount, r.confAmount], [736080, 60]);
});

test('servicios: una fecha partida por el OCR se lee igual, antes que la de corte', () => {
  const r = cuenta(': 01-1 1-2026\n: 01-12-2026');
  assert.deepEqual([r.date, r.confDate], ['2026-11-01', 85]);
});

test('servicios: si hay fechas de lectura del medidor, la fecha se revisa', () => {
  const r = cuenta('Lectura Actual\n15/03/2023\nEmision\n20/03/2023');
  assert.ok(r.confDate <= 60);
});

// ---------- Aislamiento: lo de un tipo no se aplica a otro ----------

test('aislamiento: la comprobación de IVA de tiendas no corre en un voucher', () => {
  const r = gasto('TRANSBANK\nMONTO VENTA:\n2.521\n479\n3.000\nTOTAL: $63.100');
  assert.equal(r.amount, 63100);
});

test('aislamiento: las marcas de tiendas no cambian el comercio de un pago en Servipag', () => {
  const r = gasto('SERVIPAG\nComprobante de Pago\nPago tarjeta Lider');
  assert.equal(r.merchant, 'Servipag');
});

test('aislamiento: los ingresos no pasan por las reglas de gastos', () => {
  const r = parseReceipt('Comprobante de transferencia\nMonto transferido $60.000\n15/11/2026\nWOM\nTotal a Pagar\nPagar hasta', 'INGRESO');
  assert.deepEqual([r.merchant, r.amount], ['Abono por transferencia', 60000]);
});

test('servicios: un RUT con puntos no es un monto', () => {
  const r = cuenta('Rut:\n12.345.678-9\n289.220\nTOTAL A PAGAR\n736.080');
  assert.equal(r.amount, 736080);
});

// ---------- Palabras clave de categoría ----------

for (const [texto, mala] of [
  ['MERLUZA VARITA $ 1104', 'Servicios básicos'],
  ['BIPACK YOGUR $ 990', 'Transporte'],
  ['PARMESANO METROPOLI $ 2990', 'Transporte'],
  ['ACEITE MEDICINE $ 1500', 'Entretenimiento'],
  ['PANELA $ 1500', 'Servicios básicos'],
  ['WOMAN DESODORANTE $ 2500', 'Servicios básicos'],
  ['EASYCOOK ARROZ $ 1500', 'Hogar'],
  ['DISCURSO $ 1500', 'Educación'],
]) {
  test(`categoría: una palabra clave dentro de otra no cuenta (${texto})`, () => {
    assert.notEqual(gasto(texto).category, mala);
  });
}

for (const [texto, buena] of [
  ['CUENTA DE LUZ', 'Servicios básicos'],
  ['ENEL', 'Servicios básicos'],
  ['RECARGA BIP!', 'Transporte'],
  ['CAFETERIA DEL PARQUE', 'Alimentación'],
  ['RESTAURANTE EL PUERTO', 'Alimentación'],
  ['CINE CENTRO', 'Entretenimiento'],
  ['CLINICA VETERINARIA', 'Salud'],
  ['VENTA POR CUENTA DE COMERCIAL D&S S.A.', 'Alimentación'],
]) {
  test(`categoría: la palabra completa sí cuenta (${texto})`, () => {
    assert.equal(gasto(texto).category, buena);
  });
}

// ---------- Fechas que no son de compra ----------

for (const linea of ['SALDO DE PUNTOS AL 10-11-2025 : 845', 'PUNTOS POR VENCER AL 31-10-2025 : 0', 'RES. EX. # 5283 DEL 21-06-2002', 'SALDO AL 10-11-2025']) {
  test(`fecha: no es la de compra (${linea})`, () => {
    assert.equal(gasto(`TIENDA\nTOTAL $ 5.990\n${linea}`).confDate, 30);
  });
}

test('fecha: se salta la de los puntos y toma la de compra', () => {
  const r = gasto('TIENDA\nSALDO DE PUNTOS AL 10-11-2025\nFECHA 03-12-2026');
  assert.deepEqual([r.date, r.confDate], ['2026-12-03', 92]);
});

// ---------- Líneas que no son un comercio ----------

for (const linea of ['IVA:', 'RES. T', 'RES. EX. # 5283', 'NETO $', 'MONTO VENTA:']) {
  test(`comercio: "${linea}" no es un nombre`, () => {
    assert.equal(gasto(linea).merchant, '');
  });
}

// ---------- Boleta de supermercado con precios sin punto ----------

test('tienda: "por cuenta de Comercial D&S" es el comercio', () => {
  const r = gasto('RES. T\nVENTA DE MOTOS\nVENTA POR CUENTA DE COMERCIAL D&S S.A.');
  assert.equal(r.merchant, 'Comercial D&S');
});

test('monto: un código de barras no se parte en montos', () => {
  const r = gasto('780180160010 FIDEOS\n000000073790 ARROZ');
  assert.deepEqual([r.amount, r.confAmount], [0, 0]);
});

test('monto: un número de 7 u 8 cifras, sin $ ni puntos, no es un monto', () => {
  const r = gasto('CODIGO 18016001\nLO QUE SEA');
  assert.deepEqual([r.amount, r.confAmount], [0, 0]);
});

test('monto: con $ se sigue leyendo un monto grande sin puntos', () => {
  assert.equal(gasto('PAGO $1500000').amount, 1500000);
});

test('tienda: sin la palabra Total legible, el subtotal repetido es el total propuesto', () => {
  const r = gasto('SALSA SOYA $ 1626\nPOLLO ASADO $ 2689\nSUB TOTAL\n24.604\n24.604');
  assert.deepEqual([r.amount, r.confAmount], [24604, 60]);
});

test('tienda: un monto con puntos leído una sola vez no reemplaza al que tiene $', () => {
  const r = gasto('ALGO $ 2689\nAHORRO ANUAL\n99.591');
  assert.equal(r.amount, 2689);
});

// ---------- Voucher ----------

const voucher = (cuerpo: string) => gasto(`TRANSBANK\nVENTA - COPIA CLIENTE\n${cuerpo}`);

test('voucher: el comercio es la línea bajo "Tarjeta de débito"', () => {
  const r = voucher('TARJETA DE DEBITO\nPELUQUERIA CANINA\nCALLE FALSA 123');
  assert.deepEqual([r.merchant, r.confMerchant], ['Peluqueria Canina', 70]);
});

test('voucher: también con tarjeta de crédito, saltándose etiquetas', () => {
  const r = voucher('IVA:\nTARJETA DE CREDITO\nTOTAL:\nLA ESQUINA');
  assert.equal(r.merchant, 'La Esquina');
});

test('voucher: sin un nombre creíble, el comercio queda vacío', () => {
  const r = gasto('IVA:\nTOTAL:\nAUTORIZACION: 009026');
  assert.deepEqual([r.merchant, r.confMerchant], ['', 0]);
});

test('voucher: el monto sube a confianza alta si cuadra con venta + IVA', () => {
  const r = voucher('MONTO VENTA:\nIVA:\nTOTAL:\n$117.227\n$22.273\n$139.500');
  assert.deepEqual([r.amount, r.confAmount], [139500, 95]);
});

test('voucher: si venta + IVA no coincide con el monto leído, no sube', () => {
  const r = voucher('TOTAL: $63.100\n2.521\n479\n3.000');
  assert.equal(r.amount, 63100);
  assert.ok(r.confAmount < 95);
});
