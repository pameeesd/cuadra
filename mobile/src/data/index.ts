import { RemoteAuthRepository, RemoteMovementRepository } from './remote';
import type { AuthRepository, MovementRepository } from './types';

/** Punto único de acceso a los datos (Supabase). Las pantallas solo conocen las interfaces. */
export const auth: AuthRepository = new RemoteAuthRepository();
export const movements: MovementRepository = new RemoteMovementRepository();

export { onSessionExpired } from './session';
export { isRemoteConfigured } from './supabaseHttp';
export { DataError } from './types';
