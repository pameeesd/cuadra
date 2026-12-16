import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AiResult, MovementType, User } from './model/types';

/** Usuario con sesión activa. */
interface SessionValue {
  user: User | null;
  setUser: (u: User | null) => void;
}

const SessionContext = createContext<SessionValue>({ user: null, setUser: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo(() => ({ user, setUser }), [user]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

/**
 * Datos que viajan entre las pantallas del flujo de registro
 * (fotografiar → revisar / corregir → guardar). Viven solo en memoria.
 */
export interface FlowState {
  type: MovementType;
  result: AiResult | null;
  imageUri: string | null;
  /** Momento (Date.now) en que se abrió la cámara: inicia el cronómetro de la métrica. */
  startedAt: number;
  mode: 'correct' | 'manual';
  /** Pide abrir la cámara apenas se muestre la pantalla de captura ("Tomar otra foto"). */
  retake: boolean;
}

let flow: FlowState = emptyFlow('GASTO');

export function emptyFlow(type: MovementType): FlowState {
  return { type, result: null, imageUri: null, startedAt: Date.now(), mode: 'correct', retake: false };
}

export const getFlow = (): FlowState => flow;
export const setFlow = (patch: Partial<FlowState>): FlowState => (flow = { ...flow, ...patch });
export const resetFlow = (type: MovementType): FlowState => (flow = emptyFlow(type));

/** Aviso de "Movimiento guardado" para mostrar al volver al inicio. */
let savedNotice = false;
export const markSaved = () => {
  savedNotice = true;
};
export const takeSavedNotice = (): boolean => {
  const v = savedNotice;
  savedNotice = false;
  return v;
};
