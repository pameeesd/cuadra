import { DataError } from './types';

/**
 * Conexión con Supabase (PostgreSQL + Auth). Los valores vienen de `mobile/.env`:
 *   EXPO_PUBLIC_SUPABASE_URL=https://pfojmrpmmbzhvxvcuuih.supabase.co
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY=la clave pública "anon" (Project Settings → API Keys)
 * Nunca se usa la contraseña de la base ni la clave "service_role" dentro de la app.
 */
const rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://pfojmrpmmbzhvxvcuuih.supabase.co').trim();
export const BASE_URL = rawUrl.endsWith('/') ? rawUrl.slice(0, -1) : rawUrl;
export const API_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

/** true cuando hay URL y clave anon. Sin ellas la app muestra un error de configuración. */
export function isRemoteConfigured(): boolean {
  return BASE_URL.startsWith('https://') && API_KEY.length > 20 && !API_KEY.startsWith('pega_aqui');
}

/**
 * @param path   ruta desde la URL del proyecto, por ejemplo "/rest/v1/movimientos?select=*"
 * @param body   objeto a enviar como JSON, o undefined
 * @param bearer token del usuario; si es null se usa solo la clave anon
 * @param prefer cabecera "Prefer" de PostgREST
 */
export async function supabaseRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  bearer?: string | null,
  prefer?: string,
): Promise<string> {
  const headers: Record<string, string> = { apikey: API_KEY, Accept: 'application/json' };
  // Con sesión se envía el token del usuario. Sin sesión (ingresar, crear cuenta) basta "apikey",
  // así funciona tanto la clave anon antigua como la nueva "publishable" (sb_publishable_...).
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  if (prefer) headers.Prefer = prefer;
  if (body !== undefined) headers['Content-Type'] = 'application/json; charset=utf-8';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let res: Response;
  let text: string;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    text = (await res.text()).trim();
  } catch (e) {
    throw new DataError('No hay conexión con la base de datos. Revisa tu internet e inténtalo de nuevo.', e);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new DataError(errorMessage(res.status, text), undefined, res.status);
  return text;
}

/** Traduce los errores más comunes de Supabase a mensajes para la persona. */
export function errorMessage(code: number, text: string): string {
  let msg = '';
  try {
    const j = JSON.parse(text) as Record<string, unknown>;
    msg = String(j.error_description ?? j.msg ?? j.message ?? j.error ?? '');
  } catch {
    msg = text ?? '';
  }
  const m = msg.toLowerCase();
  if (m.includes('invalid login') || m.includes('invalid_grant') || m.includes('invalid credentials')) {
    return 'Correo o contraseña incorrectos';
  }
  if (m.includes('email not confirmed')) {
    return 'Confirma tu correo antes de ingresar (revisa tu bandeja de entrada).';
  }
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'Ya existe una cuenta con ese correo';
  }
  if (m.includes('weak_password') || m.includes('password should')) {
    return 'Esa contraseña es muy débil. Usa una más larga, con letras y números.';
  }
  if (m.includes('invalid api key')) return 'La clave de Supabase de esta app no es válida.';
  if (m.includes('jwt expired') || code === 401) return 'Tu sesión expiró. Vuelve a ingresar.';
  if (code === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
  return msg === '' ? `Error de la base de datos (${code})` : msg;
}
