import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { newMovement, type Movement, type User } from '../model/types';
import { iso } from '../util/dates';
import { DataError, type AuthRepository, type MovementRepository } from './types';

/**
 * Base local (AsyncStorage) usada cuando la app no tiene la clave de Supabase: sirve para probar
 * y para la demostración sin internet. Los datos quedan solo en el celular.
 */
export const DEMO_EMAIL = 'demo@cuadra.cl';
export const DEMO_PASSWORD = 'demo1234';

const DB_KEY = 'cuadra_local_db_v1';
const SESSION_KEY = 'cuadra_local_session';

interface LocalUser {
  id: string;
  email: string;
  hash: string;
  salt: string;
  consent: boolean;
}

interface LocalDb {
  users: LocalUser[];
  movements: Movement[];
  nextId: number;
}

async function hash(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
}

function newSalt(): string {
  return Crypto.randomUUID();
}

let cache: LocalDb | null = null;

async function load(): Promise<LocalDb> {
  if (cache) return cache;
  const raw = await AsyncStorage.getItem(DB_KEY);
  cache = raw ? (JSON.parse(raw) as LocalDb) : await seedDemo();
  return cache;
}

async function save(db: LocalDb): Promise<void> {
  cache = db;
  await AsyncStorage.setItem(DB_KEY, JSON.stringify(db));
}

/** Cuenta de prueba con movimientos de ejemplo (los del Figma) para la presentación. */
async function seedDemo(): Promise<LocalDb> {
  const salt = newSalt();
  const db: LocalDb = {
    users: [{ id: '1', email: DEMO_EMAIL, salt, hash: await hash(DEMO_PASSWORD, salt), consent: true }],
    movements: [],
    nextId: 1,
  };
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const today = now.getDate();
  const day = (month: Date, d: number) => {
    const max = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return iso(month.getFullYear(), month.getMonth() + 1, Math.min(d, max));
  };
  const add = (type: 'GASTO' | 'INGRESO', merchant: string, category: string, amount: number, date: string) =>
    db.movements.push(
      newMovement({ id: String(db.nextId++), userId: '1', type, merchant, category, amount, date, createdAt: Date.now() }),
    );
  add('INGRESO', 'Sueldo', 'Sueldo', 850000, day(prev, 30));
  add('GASTO', 'Arriendo', 'Hogar', 220000, day(prev, 5));
  add('GASTO', 'Bencina Copec', 'Transporte', 20110, day(prev, 12));
  add('GASTO', 'Panadería La Espiga', 'Alimentación', 4350, day(now, Math.min(today, 14)));
  add('INGRESO', 'Abono por transferencia', 'Abono por transferencia', 60000, day(now, Math.min(today, 15)));
  add('GASTO', 'Cuenta de luz', 'Servicios básicos', 38200, day(now, Math.min(today, 18)));
  add('GASTO', 'Farmacia Central', 'Salud', 14990, day(now, Math.min(today, 20)));
  await save(db);
  return db;
}

const clean = (email: string) => email.trim().toLowerCase();

export class LocalAuthRepository implements AuthRepository {
  async login(email: string, password: string): Promise<User> {
    const db = await load();
    const u = db.users.find((x) => x.email === clean(email));
    if (u && (await hash(password, u.salt)) === u.hash) {
      await AsyncStorage.setItem(SESSION_KEY, u.id);
      return { id: u.id, email: u.email, consent: u.consent };
    }
    throw new DataError('Correo o contraseña incorrectos');
  }

  async register(email: string, password: string, consent: boolean): Promise<User> {
    const db = await load();
    const e = clean(email);
    if (db.users.some((x) => x.email === e)) throw new DataError('Ya existe una cuenta con ese correo');
    const salt = newSalt();
    const id = String(Math.max(0, ...db.users.map((x) => Number(x.id))) + 1);
    db.users.push({ id, email: e, salt, hash: await hash(password, salt), consent });
    await save(db);
    await AsyncStorage.setItem(SESSION_KEY, id);
    return { id, email: e, consent };
  }

  async currentUser(): Promise<User | null> {
    const id = await AsyncStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const u = (await load()).users.find((x) => x.id === id);
    if (!u) {
      await AsyncStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { id: u.id, email: u.email, consent: u.consent };
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem(SESSION_KEY);
  }

  async setConsent(consent: boolean): Promise<void> {
    const id = await AsyncStorage.getItem(SESSION_KEY);
    if (!id) return;
    const db = await load();
    const u = db.users.find((x) => x.id === id);
    if (u) {
      u.consent = consent;
      await save(db);
    }
  }
}

export class LocalMovementRepository implements MovementRepository {
  async list(userId: string): Promise<Movement[]> {
    const db = await load();
    return db.movements
      .filter((m) => m.userId === userId)
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  }

  async add(m: Movement): Promise<string> {
    const db = await load();
    m.id = String(db.nextId++);
    db.movements.push({ ...m, createdAt: m.createdAt > 0 ? m.createdAt : Date.now() });
    await save(db);
    return m.id;
  }

  async delete(userId: string, movementId: string): Promise<void> {
    const db = await load();
    db.movements = db.movements.filter((m) => !(m.id === movementId && m.userId === userId));
    await save(db);
  }

  async balance(userId: string): Promise<number> {
    const db = await load();
    return db.movements
      .filter((m) => m.userId === userId)
      .reduce((s, m) => s + (m.type === 'INGRESO' ? m.amount : -m.amount), 0);
  }

  async findSimilar(m: Movement): Promise<Movement | null> {
    const db = await load();
    return (
      db.movements.find(
        (x) => x.userId === m.userId && x.type === m.type && x.amount === m.amount && x.date === m.date,
      ) ?? null
    );
  }
}
