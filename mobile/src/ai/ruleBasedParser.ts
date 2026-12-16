import { fold, normalizeCategory } from '../model/categories';
import { emptyAiResult, type AiResult, type MovementType } from '../model/types';
import { isValid, iso, todayIso } from '../util/dates';
import { parseMoney } from '../util/money';

/**
 * Interpretación de respaldo cuando no hay clave de Gemini o no hay internet.
 * Busca monto, fecha, comercio y categoría en el texto del OCR con reglas simples
 * y asigna una confianza más baja cuando la regla no es segura.
 */
export const ENGINE = 'Reglas locales';

const MONEY_SRC = String.raw`\$?\s*([0-9OoIlSB]{1,3}(?:[.,][0-9OoIlSB?]{3})+|[0-9]{3,8})`;
const DATE_NUM = /(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4}|\d{2})/g;
const DATE_TXT =
  /(\d{1,2})\s*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\.?\s*(?:de\s+|del\s+)?(\d{4})/g;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** palabra clave → categoría (en orden: gana la primera que aparece). */
const KEYWORDS: Array<[string, string]> = [];
function put(category: string, ...words: string[]): void {
  for (const w of words) KEYWORDS.push([w, category]);
}
put('Alimentación', 'supermercado', 'super ', 'lider', 'jumbo', 'unimarc', 'tottus', 'santa isabel',
  'acuenta', 'alvi', 'mayorista', 'panaderia', 'carniceria', 'verduleria', 'minimarket',
  'almacen', 'restaurant', 'restoran', 'cafe', 'sushi', 'pizza', 'comida', 'botilleria');
put('Salud', 'farmacia', 'cruz verde', 'salcobrand', 'ahumada', 'dr. simi', 'clinica',
  'consulta medica', 'laboratorio', 'optica', 'dental', 'isapre', 'fonasa');
put('Servicios básicos', 'enel', 'cge', 'luz', 'electricidad', 'aguas', 'esval', 'essbio',
  'agua potable', 'metrogas', 'lipigas', 'abastible', 'gasco', 'internet', 'entel',
  'movistar', 'wom', 'claro', 'vtr', 'telefonia');
put('Hogar', 'ferreteria', 'sodimac', 'easy', 'construmart', 'imperial', 'homecenter',
  'muebles', 'ripley hogar', 'arriendo', 'condominio', 'gastos comunes');
put('Transporte', 'copec', 'shell', 'petrobras', 'aramco', 'bencina', 'combustible', 'uber',
  'didi', 'cabify', 'peaje', 'estacionamiento', 'bip', 'metro', 'turbus', 'pullman');
put('Educación', 'libreria', 'colegio', 'universidad', 'inacap', 'matricula', 'arancel', 'curso');
put('Entretenimiento', 'cine', 'cinemark', 'cineplanet', 'netflix', 'spotify', 'teatro', 'concierto');

const SKIP = ['rut', 'r.u.t', 'boleta', 'factura', 'giro', 'fecha', 's.i.i', 'sii', 'direccion',
  'casa matriz', 'www', 'electronica', 'comprobante', 'fono', 'telefono', 'hora', 'caja', 'cajero',
  'folio', 'nro', 'n°', 'santiago', 'comuna', '@'];

export function parseReceipt(ocr: string | null | undefined, type: MovementType): AiResult {
  const r = emptyAiResult(type);
  r.ocrText = ocr ?? '';
  r.engine = ENGINE;
  const lines = r.ocrText.split(/\r?\n/);
  const folded = fold(r.ocrText);

  findAmount(lines, type, r);
  findDate(folded, r);
  findMerchant(lines, folded, type, r);
  findCategory(folded, type, r);
  return r;
}

// ---------- Monto ----------

function moneyTokens(line: string): Array<{ whole: string; token: string }> {
  const out: Array<{ whole: string; token: string }> = [];
  for (const m of line.matchAll(new RegExp(MONEY_SRC, 'g'))) out.push({ whole: m[0], token: m[1] });
  return out;
}

function lastMoney(line: string): string | null {
  const all = moneyTokens(line);
  return all.length ? all[all.length - 1].token : null;
}

function findAmount(lines: string[], type: MovementType, r: AiResult): void {
  const labels = type === 'GASTO' ? ['total a pagar', 'total'] : ['monto transferido', 'monto', 'total'];
  for (const label of labels) {
    for (let i = 0; i < lines.length; i++) {
      const f = fold(lines[i]);
      if (!f.includes(label) || f.includes('subtotal') || f.includes('sub total')) continue;
      let token = lastMoney(lines[i]);
      if (token === null && i + 1 < lines.length) token = lastMoney(lines[i + 1]);
      if (token !== null && setAmount(r, token, 92)) return;
    }
  }
  // Sin etiqueta "total": se toma el mayor monto con signo $, luego el mayor número.
  let best: string | null = null;
  let bestValue = -1;
  let withSign = false;
  for (const line of lines) {
    for (const { whole, token } of moneyTokens(line)) {
      const sign = whole.includes('$');
      const v = parseMoney(clean(token));
      if (v <= 0 || v > 50_000_000) continue;
      if ((sign && !withSign) || (sign === withSign && v > bestValue)) {
        best = token;
        bestValue = v;
        withSign = sign;
      }
    }
  }
  if (best === null || !setAmount(r, best, withSign ? 62 : 45)) {
    r.amount = 0;
    r.confAmount = 0;
  }
}

/** Corrige confusiones típicas del OCR (O→0, l→1, S→5). Si hubo que corregir, baja la confianza. */
function setAmount(r: AiResult, token: string, confidence: number): boolean {
  const fixed = clean(token);
  const v = parseMoney(fixed);
  if (v <= 0) return false;
  r.amount = v;
  r.amountRaw = '$' + token.trim();
  const doubtful = fixed !== token.replace(',', '.') || token.includes('?');
  r.confAmount = doubtful ? Math.min(confidence, 54) : confidence;
  return true;
}

function clean(token: string): string {
  return token
    .replace(/,/g, '.')
    .replace(/[Oo]/g, '0')
    .replace(/[Il]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/\?/g, '0');
}

// ---------- Fecha ----------

function findDate(folded: string, r: AiResult): void {
  for (const m of folded.matchAll(DATE_NUM)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (isValid(y, mo, d)) {
      r.date = iso(y, mo, d);
      r.confDate = 92;
      return;
    }
  }
  for (const m of folded.matchAll(DATE_TXT)) {
    const d = Number(m[1]);
    const mo = MESES.indexOf(m[2]) + 1;
    const y = Number(m[3]);
    if (mo > 0 && isValid(y, mo, d)) {
      r.date = iso(y, mo, d);
      r.confDate = 85;
      return;
    }
    break; // igual que la versión Java: solo se prueba la primera coincidencia de texto
  }
  r.date = todayIso();
  r.confDate = 30;
}

// ---------- Comercio ----------

function findMerchant(lines: string[], folded: string, type: MovementType, r: AiResult): void {
  if (type === 'INGRESO' && folded.includes('transferencia')) {
    r.merchant = 'Abono por transferencia';
    r.confMerchant = 85;
    return;
  }
  let checked = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.length === 0) continue;
    if (++checked > 6) break;
    const f = fold(line);
    if (SKIP.some((s) => f.includes(s))) continue;
    const letters = [...line].filter((ch) => /\p{L}/u.test(ch)).length;
    if (letters < 3 || letters < line.length / 2) continue;
    r.merchant = titleCase(line.length > 40 ? line.substring(0, 40) : line);
    r.confMerchant = checked <= 3 ? 82 : 60;
    return;
  }
  r.merchant = type === 'GASTO' ? '' : 'Ingreso';
  r.confMerchant = 0;
}

export function titleCase(s: string): string {
  let out = '';
  let start = true;
  for (const ch of s.toLocaleLowerCase('es')) {
    out += start ? ch.toLocaleUpperCase('es') : ch;
    start = /\s/.test(ch) || ch === '-' || ch === '.';
  }
  return out.trim();
}

// ---------- Categoría ----------

function findCategory(folded: string, type: MovementType, r: AiResult): void {
  if (type === 'INGRESO') {
    if (folded.includes('sueldo') || folded.includes('remuneracion') || folded.includes('liquidacion')) {
      r.category = 'Sueldo';
      r.confCategory = 88;
    } else if (folded.includes('transferencia')) {
      r.category = 'Abono por transferencia';
      r.confCategory = 88;
    } else {
      r.category = 'Otros ingresos';
      r.confCategory = 50;
    }
    return;
  }
  const text = ` ${folded} `;
  for (const [word, category] of KEYWORDS) {
    if (text.includes(word)) {
      r.category = category;
      r.confCategory = 88;
      return;
    }
  }
  r.category = normalizeCategory('Otros gastos', 'GASTO');
  r.confCategory = 40;
}
