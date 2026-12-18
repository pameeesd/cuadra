import { fold, normalizeCategory } from '../model/categories';
import { emptyAiResult, type AiResult, type MovementType } from '../model/types';
import { isValid, iso, todayIso } from '../util/dates';
import { parseMoney } from '../util/money';
import { refineBoletaComercio } from './receiptTypes/boletaComercio';
import { refineCuentaServicios } from './receiptTypes/cuentaServicios';
import { detectReceiptType } from './receiptTypes/detect';
import { refineVoucher } from './receiptTypes/voucher';

/**
 * Interpreta el texto que leyó el OCR, en el propio celular. Busca monto, fecha, comercio y categoría en el texto del OCR con reglas simples
 * y asigna una confianza más baja cuando la regla no es segura.
 */
export const ENGINE = 'Reglas locales';

const MONEY_SRC = String.raw`\$?\s*([0-9OoIlSB]{1,3}(?:[.,][0-9OoIlSB?]{3})+|(?<!\d)[0-9]{3,8}(?!\d))`;
const DATE_NUM = /(?<!\d)(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4}|\d{2})/g;
const DATE_ISO = /(?<!\d)(20\d{2})\s*[/\-.]{1,2}\s*(\d{1,2})\s*[/\-.]{1,2}\s*(\d{1,2})(?!\d)/g;
/** Líneas "Total" que no son el total a pagar: neto, IVA, descuentos, ahorro. */
const NOT_THE_TOTAL = /\bneto\b|\biva\b|exent[oa]|afect[oa]|descuento|ahorro/;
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
  'almacen', 'restaurant', 'restoran', 'cafe', 'cafeteria', 'comercial d&s', 'sushi', 'pizza', 'comida', 'botilleria', 'bebidas');
put('Salud', 'farmacia', 'cruz verde', 'salcobrand', 'ahumada', 'dr. simi', 'clinica',
  'consulta medica', 'veterinari', 'laboratorio', 'optica', 'dental', 'isapre', 'fonasa');
put('Servicios básicos', 'enel', 'cge', 'luz', 'electricidad', 'aguas', 'esval', 'essbio',
  'agua potable', 'metrogas', 'lipigas', 'abastible', 'gasco', 'internet', 'entel',
  'movistar', 'wom', 'claro', 'vtr', 'telefonia');
put('Hogar', 'ferreteria', 'sodimac', 'easy', 'construmart', 'imperial', 'homecenter',
  'muebles', 'ripley hogar', 'arriendo', 'condominio', 'gastos comunes');
put('Transporte', 'copec', 'shell', 'petrobras', 'aramco', 'bencina', 'combustible', 'uber',
  'didi', 'cabify', 'peaje', 'estacionamiento', 'parking', 'bip', 'metro', 'turbus', 'pullman');
put('Educación', 'libreria', 'colegio', 'universidad', 'inacap', 'arancel', 'curso');
put('Entretenimiento', 'cine', 'cinemark', 'cineplanet', 'netflix', 'spotify', 'teatro', 'concierto');

const SKIP = ['rut', 'r.u.t', 'boleta', 'factura', 'giro', 'fecha', 's.i.i', 'sii', 'direccion',
  'casa matriz', 'www', 'electronica', 'comprobante', 'fono', 'telefono', 'hora', 'caja', 'cajero',
  'folio', 'nro', 'n°', 'santiago', 'comuna', '@'];

/** Saludos y direcciones: suelen ir en el encabezado, pero nunca son el nombre del comercio. */
const NOT_A_NAME =
  /^(gracias|bienvenid[oa]s?|av(?:da)?\b|avenida|calle|pasaje|psje|direccion|iva\b|neto\b|total\b|monto\b|res\.|transbank|venta\b.*\bcopia|tarjeta de|valido como|autorizacion|operacion|moneda|recibo|ticket|cafeteria con|elaboracion|venta al por)/;

/** Terminaciones de una razón social. Una línea que acaba así, arriba en la boleta, es el nombre legal. */
const LEGAL_SUFFIX = /\b(s\.?\s?a\.?|spa|s\.?\s?p\.?\s?a\.?|ltda\.?|limitada|e\.?i\.?r\.?l\.?)$/;
const ONLY_SUFFIX = /^(s\.?\s?a\.?|spa|ltda\.?|limitada)$/;
const WRAPPED = /(\by|\bde|\bdel|\ben|\bla|\be|,)$/;

/** Nombres conocidos: si aparecen en el encabezado se usan sin lo que el OCR les haya pegado al lado. */
const KNOWN_MERCHANTS = ['servipag', 'sencillito', 'unired'];

const RUT_LINE = /\br\.?\s?u\.?\s?t\b|\b\d{1,2}\.?\d{3}\.?\d{3}\s?-\s?[\dk]\b/;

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
  if (type === 'GASTO') {
    // Encima de las reglas generales, solo corren las del tipo detectado (ver receiptTypes/).
    // Los pagos en Servipag por ahora usan las generales.
    const kind = detectReceiptType(folded);
    if (kind === 'boleta-comercio') refineBoletaComercio(lines, r);
    if (kind === 'cuenta-servicios') refineCuentaServicios(lines, r);
    if (kind === 'voucher') refineVoucher(lines, r);
  }
  return r;
}

// ---------- Monto ----------

function moneyTokens(line: string): Array<{ whole: string; token: string }> {
  const out: Array<{ whole: string; token: string }> = [];
  for (const m of line.matchAll(new RegExp(MONEY_SRC, 'g'))) {
    // Un RUT ("11222333-4", "12.345.678-5") no es plata, ni un número largo sin $ ni puntos (un código).
    if (/^\s?-\s?[\dkK]\b/.test(line.slice(m.index + m[0].length))) continue;
    if (!m[0].includes('$') && /^\d{7,}$/.test(m[1])) continue;
    out.push({ whole: m[0], token: m[1] });
  }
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
      if (!f.includes(label) || f.includes('subtotal') || f.includes('sub total') || NOT_THE_TOTAL.test(f)) continue;
      let token = lastMoney(lines[i]);
      // El monto puede venir en la línea de abajo solo si esta es únicamente la etiqueta ("Total:").
      // En "Descripción Cantidad Precio Total" (encabezado de columnas) lo de abajo es un producto.
      const onlyLabel = f.replace(label, '').replace(/[^a-z]/g, '') === '';
      if (token === null && onlyLabel && i + 1 < lines.length) token = lastMoney(lines[i + 1]);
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
      // Siete cifras o más, sin $ ni puntos: es un código o un número de documento.
      if (!sign && /^\d{7,}$/.test(token)) continue;
      if ((sign && !withSign) || (sign === withSign && v > bestValue)) {
        best = token;
        bestValue = v;
        withSign = sign;
      }
    }
  }
  // Un monto repetido NO sube la confianza: el precio de un producto y el subtotal también se repiten.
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
  // Desde seis dígitos sin punto de miles, es común que el OCR haya leído el punto como un 1 ("$57.710" → "$571710").
  if (/^[^.,]{6,}$/.test(token)) r.confAmount = Math.min(r.confAmount, 60);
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

/** Líneas cuya fecha no es la de compra: puntos acumulados, saldos y la resolución del SII. */
const NOT_PURCHASE_DATE = /\bpuntos\b|\bpor vencer\b|\bsaldo\b.*\bal\b|^\W*res\b|\bres\.?\s*ex/;

/** La fecha viene después de "saldo de puntos al" / "puntos por vencer al", aunque el OCR haya partido eso en varias líneas. */
function afterPointsLabel(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 60), index).replace(/\s+/g, ' ');
  return /(saldo|puntos|vencer)[^\d]{0,30}\bal\s*$/.test(before);
}

function lineAt(text: string, index: number): string {
  const end = text.indexOf('\n', index);
  return text.slice(text.lastIndexOf('\n', index - 1) + 1, end < 0 ? text.length : end);
}

function findDate(folded: string, r: AiResult): void {
  // Año primero (2026-12-17), que si no se lee como 26-12-2017.
  for (const m of folded.matchAll(DATE_ISO)) {
    if (NOT_PURCHASE_DATE.test(lineAt(folded, m.index)) || afterPointsLabel(folded, m.index)) continue;
    if (isValid(Number(m[1]), Number(m[2]), Number(m[3]))) {
      r.date = iso(Number(m[1]), Number(m[2]), Number(m[3]));
      r.confDate = 92;
      return;
    }
  }
  for (const m of folded.matchAll(DATE_NUM)) {
    if (NOT_PURCHASE_DATE.test(lineAt(folded, m.index)) || afterPointsLabel(folded, m.index)) continue;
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
    if (NOT_PURCHASE_DATE.test(lineAt(folded, m.index)) || afterPointsLabel(folded, m.index)) continue;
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
  const header = lines
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 6);

  for (const line of header) {
    const f = fold(line);
    const known = KNOWN_MERCHANTS.find((name) => new RegExp(`\\b${name}\\b`).test(f));
    if (known) {
      r.merchant = titleCase(known);
      r.confMerchant = f === known ? 82 : 60;
      return;
    }
  }

  // El nombre legal (Fagase S A, Arcos Dorados ... SPA) es lo más confiable que trae la boleta, pero
  // el nombre comercial puede ser otro (Dunkin, McDonald's): por eso siempre se pide revisarlo.
  const legal = findLegalName(lines.map((l) => l.trim()).filter((l) => l.length > 0).slice(0, 40));
  if (legal) {
    r.merchant = titleCase(legal.length > 60 ? legal.substring(0, 60) : legal);
    r.confMerchant = 70;
    return;
  }

  // En una boleta chilena el nombre va sobre el RUT. Solo hay confianza alta si ahí hay
  // una única línea posible; en cualquier otro caso se pide a la persona que lo revise.
  const rut = header.findIndex((l) => RUT_LINE.test(fold(l)));
  const above = rut > 0 ? header.slice(0, rut).filter(looksLikeName) : [];
  const line = above.length > 0 ? above[above.length - 1] : header.find(looksLikeName);
  if (line) {
    r.merchant = titleCase(line.length > 40 ? line.substring(0, 40) : line);
    r.confMerchant = above.length === 1 ? 82 : 60;
    return;
  }
  r.merchant = type === 'GASTO' ? '' : 'Ingreso';
  r.confMerchant = 0;
}

/** Primera línea que termina en S.A., SpA, Ltda o Limitada, uniéndola con la anterior si el nombre se partió. */
function findLegalName(lines: string[]): string | null {
  for (let i = 0; i < lines.length; i++) {
    const f = fold(lines[i]);
    if (!LEGAL_SUFFIX.test(f) || RUT_LINE.test(f) || NOT_A_NAME.test(f) || /giro|casa matriz|direccion|www|@|\d{3}/.test(f)) continue;
    const prev = i > 0 ? lines[i - 1] : '';
    const fp = fold(prev);
    const letters = [...prev].filter((ch) => /\p{L}/u.test(ch)).length;
    const prevIsName = prev !== '' && letters >= prev.length / 2 && !NOT_A_NAME.test(fp) && !RUT_LINE.test(fp) && !/\d{3}/.test(fp);
    if (prevIsName && (ONLY_SUFFIX.test(f) || WRAPPED.test(fp))) return `${prev} ${lines[i]}`;
    if (ONLY_SUFFIX.test(f)) continue;
    return lines[i];
  }
  return null;
}

export function looksLikeName(line: string): boolean {
  const f = fold(line);
  if (NOT_A_NAME.test(f) || SKIP.some((s) => f.includes(s)) || /[,;]$/.test(f)) return false;
  const letters = [...line].filter((ch) => /\p{L}/u.test(ch)).length;
  return letters >= 3 && letters >= line.length / 2;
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

/**
 * La palabra clave tiene que empezar una palabra ("merluza" no es "luz"). Las cortas además tienen que
 * terminarla, con plural opcional ("woman" no es "wom"); las largas aceptan terminación ("restaurante").
 */
function keywordPattern(word: string): RegExp {
  const w = word.trim();
  const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![a-z0-9])${escaped}${w.length <= 6 ? 's?(?![a-z0-9])' : ''}`);
}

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
  // El OCR a veces parte las palabras largas ("Estacionam i entos"): para esas se prueba también sin espacios.
  const compact = folded.replace(/\s+/g, '');
  for (const [word, category] of KEYWORDS) {
    if (keywordPattern(word).test(folded) || (word.length >= 9 && !word.includes(' ') && compact.includes(word))) {
      r.category = category;
      r.confCategory = 88;
      return;
    }
  }
  // En estos lugares se pagan sobre todo cuentas. Es solo una pista: la persona lo revisa.
  if (/\b(servipag|sencillito|unired)\b/.test(folded)) {
    r.category = 'Servicios básicos';
    r.confCategory = 60;
    return;
  }
  r.category = normalizeCategory('Otros gastos', 'GASTO');
  r.confCategory = 40;
}
