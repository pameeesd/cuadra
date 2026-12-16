# CUADRA · App móvil (React Native + TypeScript)

App de CUADRA hecha con **Expo (React Native)** y **TypeScript**.

| Pantalla | Ruta |
|---|---|
| P1 · Acceso | `src/app/login.tsx` |
| P2 · Inicio y saldo | `src/app/(tabs)/index.tsx` |
| P3 · Fotografiar comprobante | `src/app/capture.tsx` |
| P4 · Resultado de la IA | `src/app/review.tsx` |
| P5 · Corregir datos | `src/app/correct.tsx` |
| P6 · Historial | `src/app/(tabs)/history.tsx` |
| P7 · Estadísticas (Semana / Mes / Año) | `src/app/(tabs)/stats.tsx` + `src/stats/statsCalculator.ts` |

## Estructura

```
mobile/
├── src/
│   ├── app/        Pantallas (Expo Router: cada archivo es una ruta)
│   ├── ai/         OCR (ML Kit), Gemini, reglas de respaldo y analizador
│   ├── data/       Supabase (Auth + REST)
│   ├── stats/      Cálculo de Estadísticas (con pruebas)
│   ├── model/      Tipos y categorías
│   ├── ui/         Componentes visuales
│   └── util/       Dinero y fechas
├── scripts/build-apk.mjs   Genera el APK
└── .env.example            Plantilla de claves
```

## Dónde interviene la IA

1. **OCR en el celular:** Google ML Kit (`@react-native-ml-kit/text-recognition`). Entra: foto. Sale: texto.
2. **Gemini:** interpreta el texto y entrega comercio, fecha, monto, categoría y confianza por campo.
   Si no hay clave o no hay internet, `ruleBasedParser.ts` lo hace con reglas.
3. Con confianza **≥ 80 %** en todos los campos se pasa a *Revisar datos*; si no, a *Corregir datos* (`ai/config.ts`).
4. El saldo lo calcula la base de datos, nunca la IA.

## Probar en el computador

```powershell
cd mobile
npm install
npm run typecheck     # revisa los tipos
npm test              # pruebas de autenticación, estadísticas, parser y Gemini
```

## Ejecutar con Supabase

La app funciona solo con cuentas reales en Supabase. Desde la carpeta `mobile/`:

1. Crea tu archivo de configuración:

   ```powershell
   copy .env.example .env
   ```

2. En [Supabase → API Keys](https://supabase.com/dashboard/project/pfojmrpmmbzhvxvcuuih/settings/api-keys) copia la clave **anon** (o la **publishable**) y pégala en `.env`, después de `EXPO_PUBLIC_SUPABASE_ANON_KEY=`. Nunca uses la `service_role` ni la contraseña de la base.
3. La base debe tener aplicadas `supabase/migrations/0001_init.sql` y `0002_estadisticas.sql` (la del proyecto ya las tiene).
4. Compila e instala: `npm run build:apk` (ver abajo) o `npm run android` con un emulador abierto.

Si falta la URL o la clave, la app muestra **Falta configurar Supabase**. Expo lee `.env` al compilar: si lo cambias, hay que volver a compilar.

El archivo `.env` no se sube a GitHub. La clave `anon` queda dentro del APK y es pública por diseño (la protegen las reglas RLS). La clave de Gemini **no** se incluye: `npm run build:apk` la deja fuera, y el APK interpreta las boletas con reglas locales. Para usar Gemini en la app publicada hay que mover la llamada a una Edge Function de Supabase.

## Generar el APK

Requisitos: Node 20+, JDK 17 y Android Studio (SDK de Android).

```powershell
npm run build:apk
```

Deja el archivo en `mobile/dist/cuadra-<versión>.apk`. Se firma con la llave de depuración que genera Expo: sirve para instalar directo en un celular (activa "instalar apps de orígenes desconocidos"). Para Google Play hace falta una llave propia.

El OCR usa código nativo (ML Kit, módulo propio en `modules/cuadra-ocr`), por eso la app **no funciona en Expo Go**: hay que instalar el APK o compilar con `npm run android`.

Notas de la compilación en Windows:

- **Rutas largas:** el código nativo de React Native genera rutas de más de 260 caracteres. Hace falta tener activado `LongPathsEnabled` de Windows y que el `ninja.exe` del SDK de Android (`Sdk\cmake\3.22.1\bin`) sea la versión 1.12 o superior (la que trae el SDK, 1.10, falla con `Filename longer than 260 characters`). Se reemplaza por un ninja nuevo, por ejemplo el de `C:\tools\ninja`.
- **Tamaño y velocidad:** por defecto solo se compila `arm64-v8a` (celulares) y `x86_64` (emulador). Para otras arquitecturas: `$env:CUADRA_ABIS="arm64-v8a,armeabi-v7a,x86_64"; npm run build:apk`.
- **R8 apagado:** la plantilla de Expo ofusca el código en release y eso rompe ML Kit (el OCR falla con un `NullPointerException`). El script lo deja apagado; para probarlo: `$env:CUADRA_MINIFY="true"; npm run build:apk`.

## Publicar en GitHub

Sube el APK como **Release** del repositorio (Releases → Draft a new release → adjuntar `cuadra-<versión>.apk`). No lo agregues a Git: `dist/` está ignorado.
