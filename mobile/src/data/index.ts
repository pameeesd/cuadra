import { LocalAuthRepository, LocalMovementRepository } from './local';
import { RemoteAuthRepository, RemoteMovementRepository } from './remote';
import { isRemoteConfigured } from './supabaseHttp';
import type { AuthRepository, MovementRepository } from './types';

/**
 * Punto único donde se elige la base de datos.
 * - REMOTE: Supabase (PostgreSQL + Auth), cuando `.env` tiene la URL y la clave anon.
 * - LOCAL: datos solo en el celular (demo), si falta la clave.
 * El resto de la app solo conoce las interfaces, así que las pantallas no cambian.
 */
export type Backend = 'LOCAL' | 'REMOTE';

export const backend: Backend = isRemoteConfigured() ? 'REMOTE' : 'LOCAL';
export const auth: AuthRepository = backend === 'REMOTE' ? new RemoteAuthRepository() : new LocalAuthRepository();
export const movements: MovementRepository =
  backend === 'REMOTE' ? new RemoteMovementRepository() : new LocalMovementRepository();

export { DataError } from './types';
export { DEMO_EMAIL, DEMO_PASSWORD } from './local';
