# Base de datos: Supabase (PostgreSQL)

La app ya está conectada a la base del proyecto en Supabase. Solo falta poner la clave pública.

## Activar la conexión

1. En Supabase: **Project Settings → API Keys** y copia la clave **anon** (pública).
2. Copia `mobile/.env.example` como `mobile/.env` y completa:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://pfojmrpmmbzhvxvcuuih.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=la_clave_anon
   ```
3. Vuelve a compilar la app: Expo incluye estas variables al compilar (ver `mobile/README.md`).

Sin `EXPO_PUBLIC_SUPABASE_ANON_KEY` la app funciona en modo local (datos solo en el celular).
`mobile/src/data/index.ts` elige el modo solo.

> Nunca pongas en la app la contraseña de la base (la cadena `postgresql://...`) ni la clave `service_role`.

## Cómo usa la app cada parte de la base

| App | Supabase |
|---|---|
| Crear cuenta / ingresar | Supabase Auth (correo y contraseña) |
| Consentimiento | `user_metadata.consent` del usuario en Auth |
| Comercio, fecha, monto | `movimientos.comercio`, `fecha`, `monto` |
| Gasto / Ingreso | `movimientos.tipo` (`gasto`, `ingreso`) |
| Foto IA / Corregido / Manual | `movimientos.origen` (`foto_ia`, `corregido`, `manual`) |
| Categoría | `movimientos.categoria_id` → `categorias` (la app usa los mismos 11 nombres) |
| Confianza de la IA | `movimientos.confianza` (jsonb), de 0 a 100 por campo, ej. `{"comercio":93,"fecha":91,"monto":54,"categoria":88,"campos_leidos":4,"campos_corregidos":1,"duracion_ms":21500}` |
| Usuario | `movimientos.user_id` (lo completa la base con `auth.uid()`) |
| Saldo | vista `saldo_usuario` |
| Estadísticas | se calculan en la app con los movimientos del usuario |

La seguridad la dan las reglas RLS: cada usuario solo ve, crea y elimina sus movimientos,
y las vistas tienen `security_invoker = on`.

## Archivos

En `mobile/src/data/`:

- `index.ts`: elige entre Supabase y el modo local.
- `supabaseHttp.ts`: URL y clave (desde `mobile/.env`), llamadas HTTP y mensajes de error.
- `session.ts`: sesión guardada y renovación del token.
- `remote.ts`: cuentas, movimientos, categorías y saldo en Supabase.
- `local.ts`: cuentas y movimientos en modo local.
- `types.ts`: interfaces que usan las pantallas.

## Si algo falla

- "Te enviamos un correo para confirmar la cuenta": Supabase pide confirmar el correo. Para pruebas,
  desactiva "Confirm email" en Authentication → Sign In / Providers → Email.
- "No hay conexión con la base de datos": revisa internet y que la URL esté bien escrita.
- "Tu sesión expiró": cierra sesión y vuelve a ingresar.
