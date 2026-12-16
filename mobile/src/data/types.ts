import type { Movement, User } from '../model/types';

/** Error con un mensaje listo para mostrar a la persona. */
export class DataError extends Error {
  /** @param status código HTTP de la respuesta; null si no hubo respuesta (sin internet) o no aplica. */
  constructor(message: string, public readonly cause?: unknown, public readonly status: number | null = null) {
    super(message);
    this.name = 'DataError';
  }
}

export interface AuthRepository {
  login(email: string, password: string): Promise<User>;
  register(email: string, password: string, consent: boolean): Promise<User>;
  /** Usuario con sesión vigente, o null. */
  currentUser(): Promise<User | null>;
  logout(): Promise<void>;
  setConsent(consent: boolean): Promise<void>;
}

export interface MovementRepository {
  /** Movimientos del usuario, del más nuevo al más antiguo. */
  list(userId: string): Promise<Movement[]>;
  /** Guarda y devuelve el id nuevo. */
  add(m: Movement): Promise<string>;
  delete(userId: string, movementId: string): Promise<void>;
  /** Ingresos menos gastos, calculado en la base (nunca por la IA). */
  balance(userId: string): Promise<number>;
  /** Movimiento con mismo tipo, monto y fecha (posible duplicado), o null. */
  findSimilar(m: Movement): Promise<Movement | null>;
}
