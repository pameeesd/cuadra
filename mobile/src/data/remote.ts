import { normalizeCategory } from '../model/categories';
import {
  AI_FIELDS,
  newMovement,
  type Movement,
  type MovementType,
  type Source,
  type User,
} from '../model/types';
import {
  accessToken,
  authedRequest,
  clearSession,
  saveSession,
  saveUser,
  savedUser,
  type SupabaseUser,
} from './session';
import { supabaseRequest } from './supabaseHttp';
import { DataError, type AuthRepository, type MovementRepository } from './types';

/** Cuentas con Supabase Auth (correo y contraseña). El consentimiento va en user_metadata.consent. */
export class RemoteAuthRepository implements AuthRepository {
  async login(email: string, password: string): Promise<User> {
    const res = await supabaseRequest('POST', '/auth/v1/token?grant_type=password', {
      email: email.trim().toLowerCase(),
      password,
    });
    return saveSession(JSON.parse(res));
  }

  async register(email: string, password: string, consent: boolean): Promise<User> {
    const res = JSON.parse(
      await supabaseRequest('POST', '/auth/v1/signup', {
        email: email.trim().toLowerCase(),
        password,
        data: { consent },
      }),
    );
    if (!res.access_token) {
      // Con "Confirm email" activado, Supabase no revela que el correo existe: responde un usuario sin identidades.
      const identities = (res.user ?? res).identities;
      if (Array.isArray(identities) && identities.length === 0) throw new DataError('Ya existe una cuenta con ese correo');
      // El proyecto pide confirmar el correo antes de entregar una sesión.
      throw new DataError('Te enviamos un correo para confirmar la cuenta. Confírmalo y luego ingresa.');
    }
    return saveSession(res);
  }

  async currentUser(): Promise<User | null> {
    const u = await savedUser();
    if (!u) return null;
    try {
      await accessToken(); // comprueba que la sesión siga vigente
      return u;
    } catch {
      // Sin internet o con Supabase caído la sesión se conserva; si fue rechazada, ya se borró.
      return savedUser();
    }
  }

  async logout(): Promise<void> {
    try {
      await supabaseRequest('POST', '/auth/v1/logout', {}, await accessToken());
    } catch {
      // Aunque falle la red, la sesión se borra del celular.
    }
    await clearSession();
  }

  async setConsent(consent: boolean): Promise<void> {
    const res = await authedRequest('PUT', '/auth/v1/user', { data: { consent } });
    await saveUser(JSON.parse(res) as SupabaseUser);
  }
}

const COLS = 'id,tipo,comercio,fecha,monto,categoria_id,origen,confianza,created_at';

interface Row {
  id: string;
  tipo: string;
  comercio: string | null;
  fecha: string | null;
  monto: number | null;
  categoria_id: number | null;
  origen: string | null;
  confianza: Record<string, number> | null;
  created_at: string | null;
}

/**
 * Movimientos en Supabase (tabla public.movimientos). Las reglas RLS de la base hacen que cada
 * persona solo vea, cree y elimine sus propios registros; user_id lo completa la base con auth.uid().
 */
export class RemoteMovementRepository implements MovementRepository {
  private categoryIds = new Map<string, number>();
  private categoryNames = new Map<number, string>();

  async list(userId: string): Promise<Movement[]> {
    await this.loadCategories();
    const rows: Row[] = JSON.parse(
      await this.get(`/rest/v1/movimientos?select=${COLS}&user_id=eq.${userId}&order=fecha.desc,created_at.desc`),
    );
    return rows.map((r) => this.fromRow(r, userId));
  }

  async add(m: Movement): Promise<string> {
    await this.loadCategories();
    const body = {
      tipo: toDbType(m.type),
      comercio: m.merchant,
      fecha: m.date,
      monto: m.amount,
      origen: sourceToDb(m.source),
      categoria_id: this.categoryIds.get(m.category) ?? null,
      confianza: confidenceJson(m),
    };
    const res = await authedRequest('POST', '/rest/v1/movimientos', body, 'return=representation');
    const created = JSON.parse(res) as Array<{ id: string }>;
    m.id = created[0].id;
    return m.id;
  }

  async delete(userId: string, movementId: string): Promise<void> {
    await authedRequest('DELETE', `/rest/v1/movimientos?id=eq.${movementId}&user_id=eq.${userId}`);
  }

  /** Saldo desde la vista saldo_usuario (la base suma ingresos y resta gastos). */
  async balance(userId: string): Promise<number> {
    const rows: Array<{ saldo: number }> = JSON.parse(
      await this.get(`/rest/v1/saldo_usuario?select=saldo&user_id=eq.${userId}`),
    );
    return rows.length === 0 ? 0 : Number(rows[0].saldo) || 0;
  }

  async findSimilar(m: Movement): Promise<Movement | null> {
    await this.loadCategories();
    const rows: Row[] = JSON.parse(
      await this.get(
        `/rest/v1/movimientos?select=${COLS}&user_id=eq.${m.userId}&tipo=eq.${toDbType(m.type)}` +
          `&monto=eq.${m.amount}&fecha=eq.${m.date}&limit=1`,
      ),
    );
    return rows.length === 0 ? null : this.fromRow(rows[0], m.userId);
  }

  private fromRow(r: Row, userId: string): Movement {
    const type: MovementType = r.tipo === 'ingreso' ? 'INGRESO' : 'GASTO';
    const m = newMovement({
      id: r.id,
      userId,
      type,
      merchant: r.comercio ?? '',
      date: r.fecha ?? '',
      amount: r.monto ?? 0,
      category:
        (r.categoria_id != null ? this.categoryNames.get(r.categoria_id) : undefined) ??
        normalizeCategory(null, type),
      source: sourceFromDb(r.origen),
      createdAt: r.created_at ? Date.parse(r.created_at) || 0 : 0,
    });
    const c = r.confianza;
    if (c) {
      m.confMerchant = c.comercio ?? -1;
      m.confDate = c.fecha ?? -1;
      m.confAmount = c.monto ?? -1;
      m.confCategory = c.categoria ?? -1;
      m.aiFields = c.campos_leidos ?? 0;
      m.correctedFields = c.campos_corregidos ?? 0;
      m.durationMs = c.duracion_ms ?? -1;
    }
    return m;
  }

  private async loadCategories(): Promise<void> {
    if (this.categoryIds.size > 0) return;
    const rows: Array<{ id: number; nombre: string }> = JSON.parse(await this.get('/rest/v1/categorias?select=id,nombre,tipo'));
    for (const c of rows) {
      this.categoryIds.set(c.nombre, c.id);
      this.categoryNames.set(c.id, c.nombre);
    }
  }

  private async get(path: string): Promise<string> {
    return authedRequest('GET', path);
  }
}

/**
 * confianza (jsonb): confianza de la IA por campo y datos de la prueba.
 * Ejemplo: {"comercio":93,"fecha":91,"monto":54,"categoria":88,"campos_leidos":4,"campos_corregidos":1,"duracion_ms":21500}
 */
export function confidenceJson(m: Movement): Record<string, number> | null {
  if (m.aiFields <= 0 && m.confMerchant < 0) return null;
  const c: Record<string, number> = {};
  if (m.confMerchant >= 0) c.comercio = m.confMerchant;
  if (m.confDate >= 0) c.fecha = m.confDate;
  if (m.confAmount >= 0) c.monto = m.confAmount;
  if (m.confCategory >= 0) c.categoria = m.confCategory;
  c.campos_leidos = m.aiFields > 0 ? m.aiFields : AI_FIELDS;
  c.campos_corregidos = m.correctedFields;
  if (m.durationMs > 0) c.duracion_ms = m.durationMs;
  return c;
}

const toDbType = (t: MovementType) => (t === 'GASTO' ? 'gasto' : 'ingreso');

export function sourceToDb(s: Source): string {
  return s === 'FOTO_IA' ? 'foto_ia' : s === 'CORREGIDO' ? 'corregido' : 'manual';
}

export function sourceFromDb(s: string | null): Source {
  return s === 'foto_ia' ? 'FOTO_IA' : s === 'corregido' ? 'CORREGIDO' : 'MANUAL';
}
