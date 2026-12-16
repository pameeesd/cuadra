import type { Movement } from '../model/types';
import { toIso } from '../util/dates';
import { formatMoney } from '../util/money';

/**
 * Cálculos de la pantalla Estadísticas. Solo considera gastos (los ingresos no se suman).
 * No depende de React Native, así que se prueba con `npm test`.
 */
export type Period = 'WEEK' | 'MONTH' | 'YEAR';

export interface Bar {
  label: string;
  value: number;
  /** Periodo actual: se dibuja en verde. */
  current: boolean;
}

export interface CategoryShare {
  name: string;
  amount: number;
  percent: number;
}

export interface StatsResult {
  totalLabel: string;
  total: number;
  totalDetail: string;
  chartTitle: string;
  chartRange: string;
  bars: Bar[];
  categories: CategoryShare[];
  key1Label: string;
  key1Value: string;
  key1Detail: string;
  key2Label: string;
  key2Value: string;
  key2Detail: string;
}

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MAX_CATEGORIES = 4;

export function computeStats(movements: Movement[], period: Period, today: Date): StatsResult {
  const gastos = movements.filter((m) => m.type === 'GASTO');
  switch (period) {
    case 'WEEK':
      return week(gastos, today);
    case 'YEAR':
      return year(gastos, today);
    default:
      return month(gastos, today);
  }
}

// ---------- Semana (lunes a domingo) ----------

function week(gastos: Movement[], today: Date): StatsResult {
  const start = startOfWeek(today);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) days.push(toIso(addDays(start, i)));
  const prevStart = addDays(start, -7);
  const prevEnd = addDays(start, -1);

  const inPeriod = between(gastos, days[0], days[6]);
  const total = sum(inPeriod);
  const prev = sum(between(gastos, toIso(prevStart), toIso(prevEnd)));
  const end = addDays(start, 6);
  const todayIso = toIso(today);

  const r = base(total);
  r.totalLabel = 'Gastado ' + weekRange(start, end);
  r.totalDetail = compare(total, prev, 'la semana anterior');
  r.chartTitle = 'Gasto por día';
  r.chartRange = 'Esta semana';
  for (let i = 0; i < 7; i++) {
    r.bars.push({ label: DIAS[i], value: sum(between(gastos, days[i], days[i])), current: days[i] === todayIso });
  }
  fillCategories(r, inPeriod);
  dailyAverage(r, 7);
  biggestExpense(r, inPeriod);
  return r;
}

// ---------- Mes ----------

function month(gastos: Movement[], today: Date): StatsResult {
  const y = today.getFullYear();
  const m = today.getMonth();
  const inPeriod = inMonth(gastos, y, m);
  const total = sum(inPeriod);

  const prevCal = new Date(y, m - 1, 1);
  const py = prevCal.getFullYear();
  const pm = prevCal.getMonth();
  const prev = sum(inMonth(gastos, py, pm));

  const r = base(total);
  r.totalLabel = 'Gastado en ' + MESES[m];
  r.totalDetail = compare(total, prev, 'en ' + MESES[pm]);
  r.chartTitle = 'Gasto por mes';
  r.chartRange = 'Últimos 6 meses';
  for (let i = 0; i < 6; i++) {
    const c = new Date(y, m - 5 + i, 1);
    r.bars.push({
      label: MESES_CORTOS[c.getMonth()],
      value: sum(inMonth(gastos, c.getFullYear(), c.getMonth())),
      current: i === 5,
    });
  }
  fillCategories(r, inPeriod);
  dailyAverage(r, new Date(y, m + 1, 0).getDate());
  biggestExpense(r, inPeriod);
  return r;
}

// ---------- Año (enero al mes actual) ----------

function year(gastos: Movement[], today: Date): StatsResult {
  const y = today.getFullYear();
  const current = today.getMonth();
  const months = current + 1;
  const prefix = `${String(y).padStart(4, '0')}-`;
  const inPeriod = gastos.filter((g) => g.date && g.date.startsWith(prefix));
  const total = sum(inPeriod);
  const average = Math.round(total / months);

  const range = months === 1 ? MESES_CORTOS[0].toLowerCase() : 'ene – ' + MESES_CORTOS[current].toLowerCase();
  const r = base(total);
  r.totalLabel = 'Gastado en ' + y;
  r.totalDetail = `Promedio de ${formatMoney(average)} al mes (${range})`;
  r.chartTitle = 'Gasto por mes';
  r.chartRange = (months === 1 ? 'Ene ' : 'Ene – ' + MESES_CORTOS[current].toLowerCase() + ' ') + y;

  let bestValue = -1;
  let bestMonth = -1;
  for (let i = 0; i < months; i++) {
    const v = sum(inMonth(gastos, y, i));
    r.bars.push({ label: MESES_CORTOS[i], value: v, current: i === current });
    if (v > bestValue) {
      bestValue = v;
      bestMonth = i;
    }
  }
  fillCategories(r, inPeriod);

  r.key1Label = 'Promedio mensual';
  r.key1Value = formatMoney(average);
  r.key1Detail = `en ${months} ${months === 1 ? 'mes' : 'meses'}`;
  r.key2Label = 'Mes con más gasto';
  if (bestValue > 0) {
    r.key2Value = formatMoney(bestValue);
    r.key2Detail = capitalize(MESES[bestMonth]);
  } else {
    r.key2Value = formatMoney(0);
    r.key2Detail = '—';
  }
  return r;
}

// ---------- Partes comunes ----------

function base(total: number): StatsResult {
  return {
    totalLabel: '',
    total,
    totalDetail: '',
    chartTitle: '',
    chartRange: '',
    bars: [],
    categories: [],
    key1Label: '',
    key1Value: '',
    key1Detail: '',
    key2Label: '',
    key2Value: '',
    key2Detail: '',
  };
}

function dailyAverage(r: StatsResult, days: number): void {
  r.key1Label = 'Promedio diario';
  r.key1Value = formatMoney(Math.round(r.total / days));
  r.key1Detail = `en ${days} días`;
}

function biggestExpense(r: StatsResult, inPeriod: Movement[]): void {
  let best: Movement | null = null;
  for (const m of inPeriod) if (best === null || m.amount > best.amount) best = m;
  r.key2Label = 'Mayor gasto';
  r.key2Value = formatMoney(best ? best.amount : 0);
  r.key2Detail = best ? best.merchant : '—';
}

/** Categorías de mayor a menor; si hay más de 4, las menores se agrupan en "Otras". */
function fillCategories(r: StatsResult, inPeriod: Movement[]): void {
  const byCat = new Map<string, number>();
  for (const m of inPeriod) byCat.set(m.category, (byCat.get(m.category) ?? 0) + m.amount);
  const entries = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  let rest = 0;
  entries.forEach(([name, amount], i) => {
    if (entries.length > MAX_CATEGORIES && i >= MAX_CATEGORIES - 1) rest += amount;
    else r.categories.push({ name, amount, percent: percent(amount, r.total) });
  });
  if (rest > 0) r.categories.push({ name: 'Otras', amount: rest, percent: percent(rest, r.total) });
}

/** "↑ 29 % más que la semana anterior ($52.300)" */
export function compare(current: number, previous: number, reference: string): string {
  if (previous <= 0) {
    return current > 0
      ? `Sin gastos registrados ${reference}`
      : `Sin gastos ${reference} ni en este periodo`;
  }
  const diff = current - previous;
  const pct = Math.round((Math.abs(diff) * 100) / previous);
  const prevText = ` (${formatMoney(previous)})`;
  if (pct === 0) return `Igual que ${reference}${prevText}`;
  return diff > 0
    ? `↑ ${pct} % más que ${reference}${prevText}`
    : `↓ ${pct} % menos que ${reference}${prevText}`;
}

/** "del 17 al 23 de noviembre" o "del 30 de noviembre al 6 de diciembre" */
export function weekRange(start: Date, end: Date): string {
  const d1 = start.getDate();
  const d2 = end.getDate();
  const m1 = start.getMonth();
  const m2 = end.getMonth();
  if (m1 === m2) return `del ${d1} al ${d2} de ${MESES[m2]}`;
  return `del ${d1} de ${MESES[m1]} al ${d2} de ${MESES[m2]}`;
}

export function startOfWeek(today: Date): Date {
  const offset = (today.getDay() + 6) % 7; // lunes = 0 ... domingo = 6
  return addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -offset);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function between(list: Movement[], fromIso: string, toIsoDate: string): Movement[] {
  return list.filter((m) => m.date && m.date >= fromIso && m.date <= toIsoDate);
}

function inMonth(list: Movement[], y: number, month0: number): Movement[] {
  const prefix = `${String(y).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}`;
  return list.filter((m) => m.date && m.date.startsWith(prefix));
}

function sum(list: Movement[]): number {
  return list.reduce((s, m) => s + m.amount, 0);
}

function percent(part: number, total: number): number {
  return total <= 0 ? 0 : Math.round((part * 100) / total);
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
