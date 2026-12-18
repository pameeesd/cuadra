import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readPhoto } from './readPhoto';

const leida = (texto: string) => async () => texto;

test('usar la foto: si todo se leyó con confianza alta, va a Revisar datos', async () => {
  const uri = 'file:///foto.jpg';
  const out = await readPhoto(uri, 'INGRESO', leida('Comprobante de transferencia\nMonto transferido $60.000\n15/11/2026'));
  assert.equal(out.route, '/review');
  assert.equal(out.flow.imageUri, uri);
  assert.equal(out.flow.mode, 'correct');
});

test('usar la foto: la misma foto se vuelve a interpretar con el tipo elegido', async () => {
  const leer = leida('Comprobante de transferencia\nMonto transferido $60.000\n15/11/2026');
  const ingreso = await readPhoto('file:///foto.jpg', 'INGRESO', leer);
  const gasto = await readPhoto('file:///foto.jpg', 'GASTO', leer);
  assert.equal(ingreso.flow.type, 'INGRESO');
  assert.equal(ingreso.flow.result.category, 'Abono por transferencia');
  assert.equal(gasto.flow.type, 'GASTO');
  assert.equal(gasto.flow.result.category, 'Otros gastos');
});

test('usar la foto: con algún dato dudoso, va a Corregir datos', async () => {
  const out = await readPhoto('file:///foto.jpg', 'GASTO', leida('algo sin total ni fecha'));
  assert.equal(out.route, '/correct');
});
