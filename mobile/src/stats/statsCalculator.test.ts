import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newMovement, type Movement } from '../model/types';
import { compare, computeStats, startOfWeek, weekRange } from './statsCalculator';

const mov = (date: string, merchant: string, category: string, amount: number, type: 'GASTO' | 'INGRESO' = 'GASTO'): Movement =>
  newMovement({ userId: '1', type, merchant, category, amount, date });

// Miércoles 25 de noviembre de 2026 (la semana va del lunes 23 al domingo 29).
const TODAY = new Date(2026, 10, 25);

const data: Movement[] = [
  mov('2026-11-05', 'Cuenta de luz', 'Servicios básicos', 38200),
  mov('2026-11-12', 'Súper El Trébol', 'Alimentación', 36830),
  mov('2026-11-20', 'Farmacia Central', 'Salud', 14990),
  mov('2026-11-24', 'Panadería', 'Alimentación', 4000),
  mov('2026-11-25', 'Feria', 'Alimentación', 3500),
  mov('2026-11-01', 'Sueldo', 'Sueldo', 850000, 'INGRESO'),
  mov('2026-10-10', 'Arriendo', 'Hogar', 97850),
  mov('2026-11-18', 'Semana pasada', 'Hogar', 52300),
];

test('mes: total, comparación con el mes anterior y categorías', () => {
  const r = computeStats(data, 'MONTH', TODAY);
  const total = 38200 + 36830 + 14990 + 4000 + 3500 + 52300;
  assert.equal(r.total, total);
  assert.equal(r.totalLabel, 'Gastado en noviembre');
  assert.equal(r.totalDetail, '↑ 2 % más que en octubre ($97.850)'.replace('2 %', `${Math.round(((total - 97850) * 100) / 97850)} %`));
  assert.equal(r.bars.length, 6);
  assert.equal(r.bars[5].current, true);
  assert.equal(r.bars[4].label, 'Oct');
  assert.equal(r.bars[4].value, 97850);
  assert.ok(!r.categories.some((c) => c.name === 'Sueldo'), 'los ingresos no cuentan');
  assert.equal(r.key1Label, 'Promedio diario');
  assert.equal(r.key1Detail, 'en 30 días');
  assert.equal(r.key2Label, 'Mayor gasto');
  assert.equal(r.key2Detail, 'Semana pasada');
});

test('semana: lunes a domingo y comparación con la semana anterior', () => {
  const r = computeStats(data, 'WEEK', TODAY);
  assert.equal(r.total, 7500);
  assert.equal(r.totalLabel, 'Gastado del 23 al 29 de noviembre');
  assert.equal(r.bars.map((b) => b.label).join(','), 'Lun,Mar,Mié,Jue,Vie,Sáb,Dom');
  assert.equal(r.bars[1].value, 4000);
  assert.equal(r.bars[2].value, 3500);
  assert.equal(r.bars[2].current, true);
  // semana anterior (16–22 nov): 52.300 + 14.990 = 67.290
  assert.equal(r.totalDetail, '↓ 89 % menos que la semana anterior ($67.290)');
  assert.equal(r.key1Detail, 'en 7 días');
});

test('año: promedio mensual y mes con más gasto', () => {
  const r = computeStats(data, 'YEAR', TODAY);
  assert.equal(r.totalLabel, 'Gastado en 2026');
  assert.equal(r.bars.length, 11);
  assert.equal(r.bars[10].current, true);
  assert.equal(r.key1Label, 'Promedio mensual');
  assert.equal(r.key2Label, 'Mes con más gasto');
  assert.equal(r.key2Detail, 'Noviembre');
  assert.equal(r.chartRange, 'Ene – nov 2026');
});

test('más de 4 categorías: las menores se agrupan en "Otras"', () => {
  const many = ['A', 'B', 'C', 'D', 'E', 'F'].map((c, i) => mov('2026-11-10', c, c, (6 - i) * 1000));
  const r = computeStats(many, 'MONTH', TODAY);
  assert.equal(r.categories.length, 4);
  assert.equal(r.categories[3].name, 'Otras');
  assert.equal(r.categories[3].amount, 3000 + 2000 + 1000);
});

test('sin datos no revienta', () => {
  const r = computeStats([], 'MONTH', TODAY);
  assert.equal(r.total, 0);
  assert.equal(r.categories.length, 0);
  assert.equal(r.key2Detail, '—');
  assert.match(r.totalDetail, /^Sin gastos/);
});

test('compare', () => {
  assert.equal(compare(100, 100, 'x'), 'Igual que x ($100)');
  assert.equal(compare(129, 100, 'la semana anterior'), '↑ 29 % más que la semana anterior ($100)');
  assert.equal(compare(50, 0, 'x'), 'Sin gastos registrados x');
});

test('startOfWeek y weekRange cruzando de mes', () => {
  const sunday = new Date(2026, 11, 6); // domingo 6 de dic
  const start = startOfWeek(sunday);
  assert.equal(start.getDate(), 30);
  assert.equal(start.getMonth(), 10);
  assert.equal(weekRange(start, new Date(2026, 11, 6)), 'del 30 de noviembre al 6 de diciembre');
});
