import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

// Almacenamiento en memoria en lugar de los módulos nativos del celular.
const secure = new Map<string, string>();
const plain = new Map<string, string>();
function fakeModule(name: string, exports: object) {
  const path = require.resolve(name);
  require.cache[path] = { id: path, filename: path, loaded: true, exports } as unknown as NodeJS.Module;
}
fakeModule('expo-secure-store', {
  getItemAsync: async (k: string) => secure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void secure.set(k, v),
  deleteItemAsync: async (k: string) => void secure.delete(k),
});
fakeModule('@react-native-async-storage/async-storage', {
  __esModule: true,
  default: {
    getItem: async (k: string) => plain.get(k) ?? null,
    setItem: async (k: string, v: string) => void plain.set(k, v),
    multiRemove: async (ks: string[]) => ks.forEach((k) => plain.delete(k)),
  },
});

const session: typeof import('./session') = require('./session');
const remote: typeof import('./remote') = require('./remote');
const auth = new remote.RemoteAuthRepository();
const repo = new remote.RemoteMovementRepository();

type Reply = { status: number; body: unknown } | 'offline';
let calls: { url: string; auth: string | null }[] = [];
let handler: (url: string, bearer: string | null) => Reply = () => ({ status: 500, body: {} });
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  const bearer = (init?.headers as Record<string, string>).Authorization ?? null;
  calls.push({ url: String(input), auth: bearer });
  const r = handler(String(input), bearer);
  if (r === 'offline') throw new TypeError('Network request failed');
  return new Response(JSON.stringify(r.body), { status: r.status });
}) as typeof fetch;

const user = { id: 'u1', email: 'a@b.cl', user_metadata: { consent: true } };
const fresh = { access_token: 'nuevo', refresh_token: 'r2', expires_in: 3600, user };
const signIn = (expiresIn: number) =>
  session.saveSession({ access_token: 'viejo', refresh_token: 'r1', expires_at: Math.floor(Date.now() / 1000) + expiresIn, user });

let expired = 0;
session.onSessionExpired?.(() => void expired++);

beforeEach(() => {
  secure.clear();
  plain.clear();
  calls = [];
  expired = 0;
});

const fails = (status: number, body: object) => {
  handler = () => ({ status, body });
};

test('registro: correo ya registrado, sin Confirm email', async () => {
  fails(422, { error_code: 'user_already_exists', msg: 'User already registered' });
  await assert.rejects(auth.register('a@b.cl', 'secreto1', true), { message: 'Ya existe una cuenta con ese correo' });
});

test('registro: correo ya registrado, con Confirm email (Supabase responde 200 sin identidades)', async () => {
  handler = () => ({ status: 200, body: { id: 'falso', email: 'a@b.cl', identities: [] } });
  await assert.rejects(auth.register('a@b.cl', 'secreto1', true), { message: 'Ya existe una cuenta con ese correo' });
});

test('registro: correo nuevo, con Confirm email', async () => {
  handler = () => ({ status: 200, body: { id: 'u2', email: 'a@b.cl', identities: [{ id: 'i' }] } });
  await assert.rejects(auth.register('a@b.cl', 'secreto1', true), /correo para confirmar/);
});

test('registro: contraseña débil se explica en español', async () => {
  fails(422, { error_code: 'weak_password', msg: 'Password should contain at least one character of each' });
  await assert.rejects(auth.register('a@b.cl', 'secreto1', true), /contraseña es muy débil/);
});

test('ingreso: contraseña incorrecta', async () => {
  fails(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
  await assert.rejects(auth.login('a@b.cl', 'mala123'), { message: 'Correo o contraseña incorrectos' });
});

test('ingreso: correo sin confirmar', async () => {
  fails(400, { error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
  await assert.rejects(auth.login('a@b.cl', 'secreto1'), /Confirma tu correo/);
});

test('ingreso: sin internet', async () => {
  handler = () => 'offline';
  await assert.rejects(auth.login('a@b.cl', 'secreto1'), /No hay conexión/);
});

test('token vigente: no se renueva', async () => {
  await signIn(3600);
  assert.equal(await session.accessToken(), 'viejo');
  assert.equal(calls.length, 0);
});

test('token vencido: se renueva y se guarda el nuevo', async () => {
  await signIn(-10);
  handler = () => ({ status: 200, body: fresh });
  assert.equal(await session.accessToken(), 'nuevo');
  assert.equal(secure.get('sb_refresh_token'), 'r2');
});

test('token vencido: varias consultas a la vez hacen una sola renovación', async () => {
  await signIn(-10);
  handler = () => ({ status: 200, body: fresh });
  await Promise.all(Array.from({ length: 8 }, () => session.accessToken()));
  assert.equal(calls.length, 1);
});

test('sesión vencida: se borra y se avisa a la app para volver al login', async () => {
  await signIn(-10);
  fails(400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
  await assert.rejects(session.accessToken(), /sesión expiró/);
  assert.equal(secure.size, 0);
  assert.equal(expired, 1);
});

for (const status of [429, 500, 503]) {
  test(`renovación con error ${status}: la sesión se conserva`, async () => {
    await signIn(-10);
    fails(status, {});
    await assert.rejects(session.accessToken());
    assert.equal(secure.get('sb_refresh_token'), 'r1');
    assert.equal(expired, 0);
  });
}

test('renovación sin internet: la sesión se conserva', async () => {
  await signIn(-10);
  handler = () => 'offline';
  await assert.rejects(session.accessToken(), /No hay conexión/);
  assert.equal(secure.get('sb_refresh_token'), 'r1');
  assert.equal(expired, 0);
});

test('abrir la app sin internet: entra con la sesión guardada', async () => {
  await signIn(-10);
  handler = () => 'offline';
  assert.equal((await auth.currentUser())?.id, 'u1');
});

test('abrir la app con Supabase caído (503): entra con la sesión guardada', async () => {
  await signIn(-10);
  fails(503, {});
  assert.equal((await auth.currentUser())?.id, 'u1');
});

test('abrir la app con la sesión vencida: va al login', async () => {
  await signIn(-10);
  fails(400, { msg: 'Invalid Refresh Token' });
  assert.equal(await auth.currentUser(), null);
});

test('consulta rechazada con 401: renueva el token y reintenta', async () => {
  await signIn(3600);
  handler = (url, bearer) =>
    url.includes('refresh_token')
      ? { status: 200, body: fresh }
      : bearer === 'Bearer nuevo'
        ? { status: 200, body: [{ saldo: 1500 }] }
        : { status: 401, body: { message: 'JWT expired' } };
  assert.equal(await repo.balance('u1'), 1500);
});

test('consulta rechazada con 401 y renovación rechazada: vuelve al login', async () => {
  await signIn(3600);
  handler = (url) =>
    url.includes('refresh_token')
      ? { status: 400, body: { msg: 'Invalid Refresh Token' } }
      : { status: 401, body: { message: 'JWT expired' } };
  await assert.rejects(repo.balance('u1'), /sesión expiró/);
  assert.equal(expired, 1);
});
