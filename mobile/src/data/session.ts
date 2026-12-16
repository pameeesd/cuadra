import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { User } from '../model/types';
import { supabaseRequest } from './supabaseHttp';
import { DataError } from './types';

/**
 * Sesión de Supabase Auth guardada en el celular. Los tokens van en el almacenamiento seguro del
 * sistema; el correo y el consentimiento, en AsyncStorage. El token de acceso dura poco y se renueva
 * solo con el token de renovación.
 */
const K = { access: 'sb_access_token', refresh: 'sb_refresh_token', user: 'sb_user' } as const;
const EXPIRES = 'sb_expires_at';

interface AuthPayload {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  user?: SupabaseUser;
}

export interface SupabaseUser {
  id: string;
  email?: string;
  user_metadata?: { consent?: boolean };
}

let refreshing: Promise<string> | null = null;

const EXPIRED = 'Tu sesión expiró. Vuelve a ingresar.';
const expiredListeners = new Set<() => void>();

/** Avisa cuando Supabase da la sesión por terminada. Devuelve la función para dejar de escuchar. */
export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener);
  return () => void expiredListeners.delete(listener);
}

async function expire(cause?: unknown): Promise<DataError> {
  await clearSession();
  expiredListeners.forEach((l) => l());
  return new DataError(EXPIRED, cause);
}

/** Guarda la respuesta de /auth/v1/token o /auth/v1/signup y devuelve el usuario. */
export async function saveSession(auth: AuthPayload): Promise<User> {
  if (!auth.user) throw new DataError('Respuesta de inicio de sesión inesperada');
  const expiresAt = auth.expires_at ?? Math.floor(Date.now() / 1000) + (auth.expires_in ?? 3600);
  await SecureStore.setItemAsync(K.access, auth.access_token ?? '');
  await SecureStore.setItemAsync(K.refresh, auth.refresh_token ?? '');
  await AsyncStorage.setItem(EXPIRES, String(expiresAt));
  return saveUser(auth.user);
}

export async function saveUser(u: SupabaseUser): Promise<User> {
  const user: User = { id: u.id, email: u.email ?? '', consent: u.user_metadata?.consent === true };
  await AsyncStorage.setItem(K.user, JSON.stringify(user));
  return user;
}

export async function savedUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(K.user);
  const refresh = await SecureStore.getItemAsync(K.refresh);
  if (!raw || !refresh) return null;
  return JSON.parse(raw) as User;
}

/** Token válido para las consultas; lo renueva si está por vencer. */
export async function accessToken(): Promise<string> {
  const token = await SecureStore.getItemAsync(K.access);
  if (!token) throw await expire();
  const expiresAt = Number(await AsyncStorage.getItem(EXPIRES)) || 0;
  if (Math.floor(Date.now() / 1000) < expiresAt - 60) return token;
  return renew(token);
}

/** Consulta con la sesión de la persona. Si la base rechaza el token, lo renueva y reintenta una vez. */
export async function authedRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  prefer?: string,
): Promise<string> {
  const token = await accessToken();
  try {
    return await supabaseRequest(method, path, body, token, prefer);
  } catch (e) {
    if (!(e instanceof DataError) || e.status !== 401) throw e;
  }
  const renewed = await renew(token);
  try {
    return await supabaseRequest(method, path, body, renewed, prefer);
  } catch (e) {
    if (e instanceof DataError && e.status === 401) throw await expire(e);
    throw e;
  }
}

/** Cambia `stale` por un token nuevo. Las llamadas simultáneas comparten una sola renovación. */
function renew(stale: string): Promise<string> {
  refreshing ??= (async () => {
    const current = await SecureStore.getItemAsync(K.access);
    if (current && current !== stale) return current; // otra consulta ya lo renovó
    const refresh = await SecureStore.getItemAsync(K.refresh);
    if (!refresh) throw await expire();
    let res: string;
    try {
      res = await supabaseRequest('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: refresh });
    } catch (e) {
      // Solo un rechazo de la sesión la termina. Sin internet, 429 o 5xx se puede reintentar después.
      if (e instanceof DataError && (e.status === 400 || e.status === 401 || e.status === 403)) throw await expire(e);
      throw e;
    }
    const payload = JSON.parse(res) as AuthPayload;
    await saveSession(payload);
    return payload.access_token ?? '';
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(K.access);
  await SecureStore.deleteItemAsync(K.refresh);
  await AsyncStorage.multiRemove([K.user, EXPIRES]);
}
