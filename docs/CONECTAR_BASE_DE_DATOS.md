# Base de datos: Supabase (PostgreSQL)

La app ya está conectada a la base del proyecto en Supabase. Solo falta poner la clave pública.

## Activar la conexión

1. En Supabase: **Project Settings → API Keys** y copia la clave **anon** (pública).
2. En Android Studio abre `local.properties` (carpeta raíz del proyecto) y agrega:
   ```
   SUPABASE_URL=https://pfojmrpmmbzhvxvcuuih.supabase.co
   SUPABASE_ANON_KEY=la_clave_anon
   ```
3. **Sync Project with Gradle Files** y ejecuta.

Sin `SUPABASE_ANON_KEY` la app funciona en modo local (SQLite en el celular, cuenta demo@cuadra.cl).
`data/DataModule.java` elige el modo solo.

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
| Confianza de la IA | `movimientos.confianza` (jsonb), ej. `{"comercio":93,"fecha":91,"monto":54,"categoria":88,"campos_leidos":4,"campos_corregidos":1,"duracion_ms":21500}` |
| Usuario | `movimientos.user_id` (lo completa la base con `auth.uid()`) |
| Saldo | vista `saldo_usuario` |
| Estadísticas | se calculan en la app con los movimientos del usuario |

La seguridad la dan las reglas RLS: cada usuario solo ve, crea y elimina sus movimientos,
y las vistas tienen `security_invoker = on`.

## Archivos

- `data/remote/RemoteConfig.java`: URL y clave (desde `local.properties`).
- `data/remote/SupabaseHttp.java`: llamadas HTTP y mensajes de error.
- `data/remote/SupabaseSession.java`: sesión guardada y renovación del token.
- `data/remote/RemoteAuthRepository.java`: cuentas.
- `data/remote/RemoteMovementRepository.java`: movimientos, categorías y saldo.

## Si algo falla

- "Te enviamos un correo para confirmar la cuenta": Supabase pide confirmar el correo. Para pruebas,
  desactiva "Confirm email" en Authentication → Sign In / Providers → Email.
- "No hay conexión con la base de datos": revisa internet y que la URL esté bien escrita.
- "Tu sesión expiró": cierra sesión y vuelve a ingresar.
